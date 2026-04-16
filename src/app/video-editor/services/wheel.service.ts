import {Injectable} from '@angular/core';

@Injectable({providedIn: 'root'})
export class WheelService {
  constructor() {}

  calculateCoordinates(e: WheelEvent, baseCoordinates: number, boundary: VideoEditor.Boundary): number {
    let delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;

    delta = Math.ceil(this.recalculateDelta(e.deltaMode, delta));

    const updatedCoordinates = baseCoordinates + delta;
    const adjustedCoordinates = this.adjustCoordinates(updatedCoordinates, boundary);

    return adjustedCoordinates;
  }

  private recalculateDelta(deltaMode: number, delta: number): number {
    const pageStep = window.innerHeight;
    const threshold = 100;

    let result = 0;

    if (deltaMode === 0) {
      result = delta;
    } else if (deltaMode === 1) {
      result = delta * 16;
    } else if (deltaMode === 2) {
      result = delta * pageStep;
    }

    if (Math.abs(result) > threshold) {
      result = result > 0 ? threshold : -threshold;
    }

    return result;
  }

  private adjustCoordinates(_offset: number, boundary: VideoEditor.Boundary): number {
    let offsetX = _offset;

    if (offsetX < boundary.left) {
      offsetX = boundary.left;
    } else if (offsetX > boundary.right) {
      offsetX = boundary.right;
    }

    return offsetX;
  }
}
