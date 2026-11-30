export class ImageResponse {
  private buffer: Buffer

  constructor(element: any, options?: any) {
    // Mock implementation that returns a minimal valid image buffer
    // Real ImageResponse generates PNG from JSX, but for tests we just need a buffer
    this.buffer = Buffer.from('mock-image-data-' + JSON.stringify(element).slice(0, 100))
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return this.buffer.buffer.slice(
      this.buffer.byteOffset,
      this.buffer.byteOffset + this.buffer.byteLength
    )
  }
}
