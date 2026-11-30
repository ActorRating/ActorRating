export class ImageResponse {
  private buffer: Buffer

  constructor(element: any, options?: any) {
    // Mock implementation that returns a realistic-sized image buffer
    // Real ImageResponse generates PNG from JSX, but for tests we just need a buffer > 10KB
    const mockData = 'mock-image-data-' + JSON.stringify(element)
    // Repeat to get > 10KB (10240 bytes)
    const repeats = Math.ceil(11000 / mockData.length)
    this.buffer = Buffer.from(mockData.repeat(repeats))
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return this.buffer.buffer.slice(
      this.buffer.byteOffset,
      this.buffer.byteOffset + this.buffer.byteLength
    )
  }
}
