// Follow camera, clamped to the world so the view never shows outside it.
// Pure logic: no canvas, no DOM.

export function createCamera(world, zoom = 1) {
  return { x: world.width / 2, y: world.height / 2, world, zoom };
}

/**
 * targetX/targetY are the interpolated focus point in world pixels.
 * viewW/viewH are the visible world size (canvas size / zoom).
 */
export function updateCamera(cam, targetX, targetY, viewW, viewH, dt = 0, followTau = 0) {
  const { width, height } = cam.world;

  // Ease toward the focus point instead of snapping to it. tau is the time it
  // takes to close about two thirds of the gap; 0 keeps the old welded camera.
  if (followTau > 0 && dt > 0) {
    const k = 1 - Math.exp(-dt / followTau);
    cam.x += (targetX - cam.x) * k;
    cam.y += (targetY - cam.y) * k;
  } else {
    cam.x = targetX;
    cam.y = targetY;
  }
  targetX = cam.x;
  targetY = cam.y;

  if (viewW >= width) cam.x = width / 2;
  else cam.x = Math.min(Math.max(targetX, viewW / 2), width - viewW / 2);

  if (viewH >= height) cam.y = height / 2;
  else cam.y = Math.min(Math.max(targetY, viewH / 2), height - viewH / 2);

  return cam;
}
