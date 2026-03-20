declare module '../../../server/src/index.ts' {
  export class Agent {
    constructor(config: any);
    chat(message: string, options?: any): Promise<any>;
    streamChat(message: string): AsyncGenerator<any>;
  }
}
