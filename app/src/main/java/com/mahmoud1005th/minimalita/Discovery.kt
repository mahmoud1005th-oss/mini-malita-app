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
                .put("name", name)
                .put("port", gamePort)
                .put("players", 0)
                .toString()
                .toByteArray()
            for (addr in broadcastAddresses()) {
                runCatching {
                    s.send(DatagramPacket(payload, payload.size, addr, discoveryPort))
                }
            }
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
