import * as T from 'three';
import type { CameraPose } from '../animation/director';
import { mixOrbital, smooth } from '../animation/director';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class CameraRig {
  elevated = false;
  plateY = 2.24;
  plateScale = 1;
  onManual: () => void = () => {};
  camera = new T.PerspectiveCamera(31, 1, 0.005, 100);
  controls: OrbitControls;
  goal: T.Vector3 | null = null;
  goalFov: number | null = null;
  target = new T.Vector3(0, 1.38, 0);
  private transition: { from: CameraPose; elapsed: number; duration: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.75;
    this.controls.zoomSpeed = 0.88;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 0.08;
    this.controls.maxDistance = 26;
    this.controls.target.copy(this.target);
    this.controls.addEventListener('start', () => {
      this.goal = null;
      this.goalFov = null;
      this.transition = null;
      this.onManual();
    });
    this.preset('hero', true);
  }

  preset(kind: 'hero' | 'top' | 'macro', instant = false) {
    const from = this.pose();
    const lift = this.plateY - 2.24;
    const nextFov = kind === 'macro' ? 26 : kind === 'top' ? 30 : 31;
    this.target.set(
      kind === 'macro' ? 0.55 * this.plateScale : 0,
      (kind === 'macro' ? 2.252 : this.elevated ? 3.05 : kind === 'hero' ? 1.38 : 2.24) + lift,
      kind === 'macro' ? 0.55 * this.plateScale : 0,
    );
    this.goal = new T.Vector3(
      ...((kind === 'top'
        ? [0, this.elevated ? 13.6 : 10.2, 0.025]
        : kind === 'macro'
          ? [0.84, 2.6, 1.18]
          : this.elevated
            ? [6.9, 7.6, 9.2]
            : [4.5, 4.1, 6.4]) as [number, number, number]),
    );
    this.goal.y += lift;
    if (kind === 'macro') {
      this.goal.x += 0.55 * (this.plateScale - 1);
      this.goal.z += 0.55 * (this.plateScale - 1);
    }
    const fit = kind === 'macro' ? 1 : Math.max(1, this.plateScale, 1.15 / this.camera.aspect);
    this.goal.sub(this.target).multiplyScalar(fit).add(this.target);
    this.goalFov = nextFov;
    this.transition = { from, elapsed: 0, duration: kind === 'macro' ? 1.7 : 1.15 };
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.goal);
      this.controls.target.copy(this.target);
      this.goal = null;
      this.goalFov = null;
      this.transition = null;
    }
    this.controls.update();
  }

  pose() {
    return {
      position: this.camera.position.toArray(),
      target: this.controls.target.toArray(),
      fov: this.camera.fov,
    };
  }

  bookmark(p: CameraPose) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.restore(p);
      return;
    }
    this.goalFov = p.fov ?? 31;
    this.target.fromArray(p.target);
    this.goal = new T.Vector3().fromArray(p.position);
    this.transition = { from: this.pose(), elapsed: 0, duration: 1.35 };
  }

  restore(p: { position: number[]; target: number[]; fov?: number }) {
    this.goal = null;
    this.goalFov = null;
    this.transition = null;
    this.camera.fov = p.fov ?? 31;
    this.camera.updateProjectionMatrix();
    this.camera.position.fromArray(p.position);
    this.controls.target.fromArray(p.target);
    this.controls.update();
  }

  applyPose(p: CameraPose) {
    this.goal = null;
    this.goalFov = null;
    this.transition = null;
    this.camera.position.fromArray(p.position);
    this.controls.target.fromArray(p.target);
    this.camera.up.fromArray(p.up ?? [0, 1, 0]);
    this.camera.fov = p.fov ?? 31;
    this.camera.focus = p.focus ?? 10;
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  tick(dt: number) {
    let animating = false;
    if (this.goal && this.transition) {
      const transition = this.transition;
      transition.elapsed = Math.min(transition.duration, transition.elapsed + dt);
      const b = smooth(transition.elapsed / transition.duration);
      this.controls.target.fromArray(transition.from.target).lerp(this.target, b);
      this.camera.position.fromArray(
        mixOrbital(
          transition.from.position,
          transition.from.target,
          this.goal.toArray(),
          this.target.toArray(),
          b,
          this.controls.target.toArray(),
        ),
      );
      if (this.goalFov != null) {
        this.camera.fov =
          (transition.from.fov ?? 31) + (this.goalFov - (transition.from.fov ?? 31)) * b;
        this.camera.updateProjectionMatrix();
      }
      animating = true;
      if (transition.elapsed >= transition.duration) {
        this.camera.position.copy(this.goal);
        this.controls.target.copy(this.target);
        if (this.goalFov != null) {
          this.camera.fov = this.goalFov;
          this.camera.updateProjectionMatrix();
        }
        this.goal = null;
        this.goalFov = null;
        this.transition = null;
      }
    }
    return this.controls.update() || animating;
  }

  dispose() {
    this.controls.dispose();
  }
}
