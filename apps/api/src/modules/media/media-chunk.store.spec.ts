import { MediaChunkStore } from './media-chunk.store';

const ID = '11111111-1111-4111-8111-111111111111';
const MAX = 1000;

describe('MediaChunkStore', () => {
  afterEach(() => jest.useRealTimers());

  it('joins chunks in index order, whatever order they arrived in', () => {
    const store = new MediaChunkStore();
    store.put('u1', ID, 1, Buffer.from('world'), MAX);
    store.put('u1', ID, 0, Buffer.from('hello '), MAX);
    expect(store.take('u1', ID, 2).toString()).toBe('hello world');
    expect(() => store.take('u1', ID, 2)).toThrow(); // forgotten after take
  });

  it('replaces a retried chunk instead of counting it twice', () => {
    const store = new MediaChunkStore();
    store.put('u1', ID, 0, Buffer.alloc(600), MAX);
    store.put('u1', ID, 0, Buffer.alloc(600), MAX);
    store.put('u1', ID, 1, Buffer.alloc(300), MAX);
    expect(store.take('u1', ID, 2).length).toBe(900);
  });

  it('rejects an incomplete upload and one over the size limit', () => {
    const store = new MediaChunkStore();
    store.put('u1', ID, 0, Buffer.from('a'), MAX);
    store.put('u1', ID, 2, Buffer.from('c'), MAX);
    expect(() => store.take('u1', ID, 3)).toThrow();
    expect(() => store.take('u1', ID, 2)).toThrow();
    expect(() => store.put('u1', ID, 3, Buffer.alloc(MAX), MAX)).toThrow();
  });

  it('keeps uploads of different users apart', () => {
    const store = new MediaChunkStore();
    store.put('u1', ID, 0, Buffer.from('mine'), MAX);
    expect(() => store.take('u2', ID, 1)).toThrow();
    expect(store.take('u1', ID, 1).toString()).toBe('mine');
  });

  it('drops uploads left unfinished', () => {
    jest.useFakeTimers();
    const store = new MediaChunkStore();
    store.put('u1', ID, 0, Buffer.from('x'), MAX);
    jest.advanceTimersByTime(11 * 60_000);
    expect(() => store.take('u1', ID, 1)).toThrow();
  });
});
