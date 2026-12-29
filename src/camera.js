import * as THREE from 'three';
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class FollowCamera {
  constructor(world) {
    this.world = world;
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.3, 600);
    this.snap = true; this.orbit = 0; this.idle = 0; this.dist = 6; this.shake = 0;
  }

  update(target, yaw, speed, lookX, dt) {
    if (this.snap) { this.yaw = yaw; this.orbit = 0; this.y = target.y; }
    this.yaw += wrap(yaw - this.yaw) * damp(5.5, dt);
    // Drag to look around; it swings back once you let go and drive on.
    if (lookX) { this.orbit = wrap(this.orbit - lookX * 0.006); this.idle = 0; } else this.idle += dt;
    if (this.idle > 1.2 && Math.abs(speed) > 1.5) this.orbit *= 1 - damp(3, dt);
    this.y += (target.y - this.y) * damp(9, dt);

    const a = this.yaw + this.orbit, fast = Math.min(1, Math.abs(speed) / 30);
    let want = 5.4 + fast * 1.5;
    const dx = -Math.sin(a), dz = -Math.cos(a);
    const free = this.world.collision.clearFraction(target.x, target.z, target.x + dx * (want + 0.6), target.z + dz * (want + 0.6), 2);
    want = Math.min(want, Math.max(1.2, free * (want + 0.6) - 0.6));
    // Pull in at once when a wall is behind, ease back out afterwards.
    this.dist = want < this.dist || this.snap ? want : this.dist + (want - this.dist) * damp(3, dt);
    this.snap = false;

    this.cam.position.set(target.x + dx * this.dist, this.y + 2.35, target.z + dz * this.dist);
    this.cam.lookAt(target.x - dx * 2.5, this.y + 1.05, target.z - dz * 2.5);
    if (this.shake > 0.01) { const k = this.shake; this.cam.position.x += (Math.random() - 0.5) * k; this.cam.position.y += (Math.random() - 0.5) * k; this.shake *= Math.exp(-7 * dt); }
    const fov = 60 + fast * 12;
    if (Math.abs(fov - this.cam.fov) > 0.05) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
}
