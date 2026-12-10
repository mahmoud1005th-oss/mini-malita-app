package com.mahmoud1005th.minimalita

import android.content.Context
import fi.iki.elonen.NanoHTTPD
import fi.iki.elonen.NanoWSD
import java.io.IOException

/**
 * Two jobs in one socket, because they are the same socket:
 *
 * 1. Serve the game's files to this phone's own WebView. That is what makes the
 *    page a normal http origin, which ES modules need.
 *
 * 2. Relay the room. The authoritative simulation stays in the host phone's
 *    page - the same room.js logic the web build uses - and this class is a
 *    dumb pipe: anything the host sends goes to every guest, anything a guest
 *    sends goes to the host. No physics here, so the app can never disagree
 *    with the client about how a jump lands.
 */
class GameServer(
    private val context: Context,
    private val port: Int,
    private val discoveryPort: Int,
) : NanoWSD(port) {

    private val sockets = mutableListOf<Ws>()
    private var host: Ws? = null

    override fun serve(session: IHTTPSession): Response {
        val uri = session.uri ?: "/"
        if (uri == "/ws") {
            // NanoWSD.serve() is what performs the upgrade handshake and then
            // calls openWebSocket(), so the request is handed straight to it.
            return super.serve(session)
        }
        if (uri == "/diag") {
            // The screen a person reads out loud when the room list is empty.
            return newFixedLengthResponse(
                Response.Status.OK, "application/json",
                Discovery.diagJson(port, listening, discoveryPort)
            )
        }
        if (uri == "/peers") {
            return newFixedLengthResponse(
                Response.Status.OK, "application/json", Discovery.peersJson()
            )
        }
        return serveAsset(uri)
    }

    private fun serveAsset(uri: String): Response {
        val path = if (uri == "/" || uri.isEmpty()) "index.html" else uri.trimStart('/')
        val mime = when {
            path.endsWith(".js") -> "text/javascript"
            path.endsWith(".css") -> "text/css"
            path.endsWith(".html") -> "text/html"
            path.endsWith(".png") -> "image/png"
            path.endsWith(".webp") -> "image/webp"
            path.endsWith(".json") -> "application/json"
            else -> "application/octet-stream"
        }
        return try {
            val stream = context.assets.open(path)
            newChunkedResponse(Response.Status.OK, mime, stream)
        } catch (e: IOException) {
            newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "not found")
        }
    }

    companion object {
        // Set by MainActivity once the socket is actually listening, so the
        // diagnostic tells the truth about the server rather than about intent.
        @Volatile var listening = false
    }

    override fun openWebSocket(handshake: IHTTPSession): WebSocket {
        val socket = Ws(handshake)
        val isHost = (handshake.parms["host"] ?: "0") == "1"
        synchronized(sockets) {
            sockets.add(socket)
            if (isHost && host == null) host = socket
        }
        return socket
    }

    private inner class Ws(handshake: IHTTPSession) : NanoWSD.WebSocket(handshake) {
        override fun onOpen() {}
        override fun onClose(code: WebSocketFrame.CloseCode, reason: String?, initiatedByRemote: Boolean) {
            synchronized(sockets) {
                sockets.remove(this)
                if (host === this) host = null
            }
        }
        override fun onException(exception: IOException) {}
        override fun onMessage(message: WebSocketFrame) {
            val text = message.textPayload ?: return
            synchronized(sockets) {
                if (this === host) {
                    // The host's frame goes to everyone else.
                    for (s in sockets) if (s !== host) runCatching { s.send(text) }
                } else {
                    runCatching { host?.send(text) }
                }
            }
        }
        override fun onPong(pong: WebSocketFrame) {}
    }
}
