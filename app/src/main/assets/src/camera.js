// Follow camera. The soldier is held at a fixed height in the view and the
// world moves under him, so the controls can never cover him. The world clamp
// is a preference; the safe box below is the rule, and it wins: at a map edge
// the view shows empty space rather than pushing him under a button.
// Pure logic: no canvas, no DOM.

export function createCamera(world, zoom = 1) {
  return { x: world.width / 2, y: world.height / 2, world, zoom };
}

/**
 * targetX  interpolated focus x in world pixels (the soldier's centre)
 * feetY    interpolated world y of his feet
 * viewW/viewH are the visible world size (canvas size / zoom).
 * framing:
 *   anchorY      where his feet sit in the view when nothing else binds
 *   floorY       the lowest his feet may be drawn (bottom control band)
 *   headMinY     the highest his head may be drawn (top HUD strip)
 *   marginLeft   the leftmost his sprite may reach
 *   marginRight  the rightmost his sprite may reach
 *   spriteW/spriteH  his drawn box in world pixels (nameplate included)
 */
export function updateCamera(cam, targetX, feetY, viewW, viewH, dt = 0, followTau = 0, framing = {}) {
  const { width, height } = cam.world;
  const anchorY = framing.anchorY == null ? 0.5 : framing.anchorY;
  const floorY = framing.floorY == null ? 1 : framing.floorY;
  const headMinY = framing.headMinY == null ? 0 : framing.headMinY;
  const marginLeft = framing.marginLeft == null ? 0 : framing.marginLeft;
  const marginRight = framing.marginRight == null ? 0 : framing.marginRight;
  const halfW = (framing.spriteW || 0) / 2;
  const spriteH = framing.spriteH || 0;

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

  // Then the safe box, which the map edge may not break: his sprite stays
  // clear of the top HUD strip, the bottom control band and the side controls.
  const yLow = feetY + viewH * (0.5 - floorY);
  const yHigh = feetY + viewH * (0.5 - headMinY - spriteH / viewH);
  cam.y = Math.min(Math.max(cam.y, yLow), yHigh);

  const xLow = targetX - viewW * (0.5 - marginRight) + halfW;
  const xHigh = targetX + viewW * (0.5 - marginLeft) - halfW;
  if (xLow <= xHigh) cam.x = Math.min(Math.max(cam.x, xLow), xHigh);

  return cam;
}
