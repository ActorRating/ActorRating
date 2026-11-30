export class ImageResponse {
  private buffer: Buffer

  constructor(element: any, options?: any) {
    // Mock implementation - returns minimal buffer
    // Real ImageResponse generates PNG from JSX using dynamic imports
    this.buffer = Buffer.from('mock-image-data')
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return this.buffer.buffer.slice(
      this.buffer.byteOffset,
      this.buffer.byteOffset + this.buffer.byteLength
    )
  }
}
