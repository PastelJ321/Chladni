/**
 * Zero-allocation uniform spatial hash grid for O(N) broad-phase DEM contact search.
 * Maps active particles in plate (X, Z) coordinates into uniform cells of width >= 2 * r_max.
 */
export class SpatialHashGrid {
  readonly nx: number;
  readonly nz: number;
  readonly invCellX: number;
  readonly invCellZ: number;
  readonly head: Int32Array;
  readonly next: Int32Array;
  readonly capacity: number;

  constructor(width: number, height: number, cellSize: number, particleCapacity: number) {
    const h = Math.max(0.001, cellSize);
    this.nx = Math.max(1, Math.min(256, Math.ceil(width / h)));
    this.nz = Math.max(1, Math.min(256, Math.ceil(height / h)));
    this.invCellX = this.nx / width;
    this.invCellZ = this.nz / height;
    this.head = new Int32Array(this.nx * this.nz);
    this.next = new Int32Array(particleCapacity);
    this.capacity = particleCapacity;
    this.head.fill(-1);
  }

  /** Rebuild cell linked lists in O(N) with zero heap allocations. */
  build(
    count: number,
    px: Float64Array,
    pz: Float64Array,
    active: Uint8Array,
    width: number,
    height: number,
  ): void {
    this.head.fill(-1);
    const nx = this.nx,
      nz = this.nz,
      invX = this.invCellX,
      invZ = this.invCellZ;
    for (let i = 0; i < count; i++) {
      if (!active[i]) continue;
      const x = px[i] * width,
        z = pz[i] * height;
      const cx = Math.max(0, Math.min(nx - 1, Math.floor(x * invX)));
      const cz = Math.max(0, Math.min(nz - 1, Math.floor(z * invZ)));
      const cell = cz * nx + cx;
      this.next[i] = this.head[cell];
      this.head[cell] = i;
    }
  }

  /**
   * Invoke callback(i, j) for every candidate pair (i < j) in the same or adjacent cells.
   * Each cell checks itself + 4 forward neighbor cells to avoid visiting any pair twice.
   */
  forEachCandidatePair(callback: (i: number, j: number) => void): void {
    const nx = this.nx,
      nz = this.nz,
      head = this.head,
      next = this.next;
    for (let cz = 0; cz < nz; cz++) {
      const row = cz * nx;
      for (let cx = 0; cx < nx; cx++) {
        const cell = row + cx;
        let i = head[cell];
        if (i === -1) continue;
        // 1) Pairs within the same cell
        while (i !== -1) {
          let j = next[i];
          while (j !== -1) {
            callback(i, j);
            j = next[j];
          }
          // 2) Pairs with forward neighbor cells: (+1, 0), (-1, +1), (0, +1), (+1, +1)
          if (cx + 1 < nx) {
            let k = head[cell + 1];
            while (k !== -1) {
              callback(i, k);
              k = next[k];
            }
          }
          if (cz + 1 < nz) {
            const nextRow = (cz + 1) * nx;
            if (cx > 0) {
              let k = head[nextRow + cx - 1];
              while (k !== -1) {
                callback(i, k);
                k = next[k];
              }
            }
            {
              let k = head[nextRow + cx];
              while (k !== -1) {
                callback(i, k);
                k = next[k];
              }
            }
            if (cx + 1 < nx) {
              let k = head[nextRow + cx + 1];
              while (k !== -1) {
                callback(i, k);
                k = next[k];
              }
            }
          }
          i = next[i];
        }
      }
    }
  }
}
