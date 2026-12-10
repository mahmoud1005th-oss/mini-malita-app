package com.mahmoud1005th.minimalita

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.NetworkInterface

/**
 * Finding the host with nothing typed.
 *
 * A UDP shout once a second: "this phone is hosting Mini Malita, here is my
 * name and my port". Every phone on the hotspot listens on the same port and
 * builds the list from what it hears. Broadcast rather than mDNS on purpose -
 * mDNS is blocked on a fair number of Android hotspots, plain broadcast is not.
 *
 * The list is served to the game page at /peers, so the JavaScript does not
 * need to know any of this exists.
 */
class Discovery(
    private val context: Context,
    private val gamePort: Int,
    private val discoveryPort: Int,
) {
    // Every copy of the app shouts on the same port, and a phone hears its own
    // broadcast. Without an identity the host would list its own room.
    private val selfId = java.util.UUID.randomUUID().toString()

    @Volatile private var running = false
    private var socket: DatagramSocket? = null
    private var beat: Thread? = null
    private var listen: Thread? = null

    fun start() {
        if (running) return
        running = true
        socket = runCatching {
            DatagramSocket(null).apply {
                reuseAddress = true
                bind(java.net.InetSocketAddress("0.0.0.0", discoveryPort))
            }
        }.getOrNull()
        val s = socket ?: return
        s.broadcast = true
        beat = Thread { beatLoop(s) }.also { it.isDaemon = true; it.start() }
        listen = Thread { listenLoop(s) }.also { it.isDaemon = true; it.start() }
    }

    fun pause() { stop() }

    fun resume() { start() }

    fun stop() {
        running = false
        runCatching { socket?.close() }
        socket = null
        beat = null
        listen = null
    }

    private fun beatLoop(s: DatagramSocket) {
        val name = hostName()
        while (running) {
            val payload = JSONObject()
                .put("id", selfId)
                .put("name", name)
                .put("port", gamePort)
                .put("players", 0)
                .toString()
                .toByteArray()
            val targets = broadcastAddresses()
            for (addr in targets) {
                runCatching {
                    s.send(DatagramPacket(payload, payload.size, addr, discoveryPort))
                }
            }
            noteBeacon(System.currentTimeMillis(), targets.map { it.hostAddress ?: "" })
            Thread.sleep(1000)
        }
    }

    private fun listenLoop(s: DatagramSocket) {
        val buf = ByteArray(512)
        while (running) {
            val packet = DatagramPacket(buf, buf.size)
            try {
                s.receive(packet)
            } catch (e: Exception) {
                if (!running) return
                continue
            }
            val text = String(packet.data, 0, packet.length)
            val host = packet.address?.hostAddress ?: continue
            if (host == "127.0.0.1") continue
            runCatching {
                val obj = JSONObject(text)
                if (obj.optString("id") == selfId) continue
                val entry = JSONObject()
                    .put("name", obj.optString("name", "لاعب"))
                    .put("host", host)
                    .put("port", obj.optInt("port", gamePort))
                    .put("players", obj.optInt("players", 0))
                    .put("seen", System.currentTimeMillis())
                synchronized(peers) { peers[host] = entry }
            }
        }
    }

    private fun hostName(): String {
        val prefs = context.getSharedPreferences("minimalita", Context.MODE_PRIVATE)
        return prefs.getString("playerName", null) ?: "لاعب"
    }

    private fun broadcastAddresses(): List<InetAddress> {
        val out = mutableListOf<InetAddress>()
        runCatching { out.add(InetAddress.getByName("255.255.255.255")) }
        runCatching {
            for (iface in NetworkInterface.getNetworkInterfaces()) {
                if (!iface.isUp || iface.isLoopback) continue
                for (addr in iface.interfaceAddresses) {
                    addr.broadcast?.let { out.add(it) }
                }
            }
        }
        return out.distinct()
    }

    companion object {
        private val peers = LinkedHashMap<String, JSONObject>()

        // What the diagnostic screen reads: when the last beacon went out and
        // to which addresses, so an empty room list can say why instead of
        // just being empty.
        @Volatile private var lastBeaconAt = 0L
        @Volatile private var lastTargets: List<String> = emptyList()

        fun noteBeacon(at: Long, targets: List<String>) {
            lastBeaconAt = at
            lastTargets = targets
        }

        /** Everything the phone-side diagnostic shows, as one JSON object. */
        fun diagJson(serverPort: Int, serverUp: Boolean, discoveryPort: Int): String {
            val now = System.currentTimeMillis()
            val ifaces = JSONArray()
            runCatching {
                for (iface in NetworkInterface.getNetworkInterfaces()) {
                    if (!iface.isUp || iface.isLoopback) continue
                    for (addr in iface.interfaceAddresses) {
                        val entry = JSONObject()
                            .put("name", iface.name)
                            .put("address", addr.address?.hostAddress ?: "")
                            .put("broadcast", addr.broadcast?.hostAddress ?: "")
                        ifaces.put(entry)
                    }
                }
            }
            val targets = JSONArray()
            for (t in lastTargets) targets.put(t)
            val heard = JSONArray()
            synchronized(peers) {
                peers.entries.removeAll { now - it.value.optLong("seen") > 5000 }
                for (entry in peers.values) {
                    heard.put(
                        JSONObject()
                            .put("name", entry.optString("name"))
                            .put("host", entry.optString("host"))
                            .put("port", entry.optInt("port"))
                            .put("ageMs", now - entry.optLong("seen"))
                    )
                }
            }
            return JSONObject()
                .put("server", JSONObject().put("up", serverUp).put("port", serverPort))
                .put("discovery", JSONObject()
                    .put("port", discoveryPort)
                    .put("beaconAgeMs", if (lastBeaconAt == 0L) -1 else now - lastBeaconAt)
                    .put("targets", targets))
                .put("interfaces", ifaces)
                .put("peers", heard)
                .toString()
        }

        fun peersJson(): String {
            val now = System.currentTimeMillis()
            val arr = JSONArray()
            synchronized(peers) {
                peers.entries.removeAll { now - it.value.optLong("seen") > 5000 }
                for (entry in peers.values) arr.put(entry)
            }
            return JSONObject().put("peers", arr).toString()
        }
    }
}
