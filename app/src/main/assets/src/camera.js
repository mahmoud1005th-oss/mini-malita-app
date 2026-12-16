// Follow camera. The soldier is held at a fixed height in the view and the
// world moves under him, so the controls in the bottom band (pad, grenade,
// melee, fire) can never cover him. The world clamp is a preference; the
// framing window below is the rule, and it wins: at a map edge the view shows
// empty space rather than pushing him down into the buttons.
// Pure logic: no canvas, no DOM.

export function createCamera(world, zoom = 1) {
  return { x: world.width / 2, y: world.height / 2, world, zoom };
}

/**
 * targetX  interpolated focus x in world pixels (the soldier's centre)
 * feetY    interpolated world y of his feet
 * viewW/viewH are the visible world size (canvas size / zoom).
 * framing: { anchorY, floorY, ceilY, sideMargin } as fractions of the view.
 */
export function updateCamera(cam, targetX, feetY, viewW, viewH, dt = 0, followTau = 0, framing = {}) {
  const { width, height } = cam.world;
  const anchorY = framing.anchorY == null ? 0.5 : framing.anchorY;
  const floorY = framing.floorY == null ? 1 : framing.floorY;
  const ceilY = framing.ceilY == null ? 0 : framing.ceilY;
  const sideMargin = framing.sideMargin || 0;

  // The screen position of a world point is view/2 + (point - cam) * zoom, so
  // a fraction f of the view height means cam = point + viewH * (0.5 - f).
  // Zoom cancels out of the fraction, which is why this stays in world units.
  const aimX = targetX;
  const aimY = feetY + viewH * (0.5 - anchorY);

  // Ease toward the aim point instead of snapping to it. tau is the time it
  // takes to close about two thirds of the gap; 0 welds the camera on.
  if (followTau > 0 && dt > 0) {
    const k = 1 - Math.exp(-dt / followTau);
    cam.x += (aimX - cam.x) * k;
    cam.y += (aimY - cam.y) * k;
  } else {
    cam.x = aimX;
    cam.y = aimY;
  }

  // Prefer a view inside the map.
  if (viewW >= width) cam.x = width / 2;
  else cam.x = Math.min(Math.max(cam.x, viewW / 2), width - viewW / 2);

  if (viewH >= height) cam.y = height / 2;
  else cam.y = Math.min(Math.max(cam.y, viewH / 2), height - viewH / 2);

  // Then the framing window, which is the rule the map edge may not break:
  // his feet never drop below the floor line, and he never leaves the sides.
  const yLow = feetY + viewH * (0.5 - floorY);
  const yHigh = feetY + viewH * (0.5 - ceilY);
  cam.y = Math.min(Math.max(cam.y, yLow), yHigh);

  if (sideMargin > 0 && sideMargin < 0.5) {
    const half = viewW * (0.5 - sideMargin);
    cam.x = Math.min(Math.max(cam.x, targetX - half), targetX + half);
  }

  return cam;
}
