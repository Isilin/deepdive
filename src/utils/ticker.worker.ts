/** Sends an empty message every so many milliseconds: see useHiddenRefresh. */
self.onmessage = ({ data }: MessageEvent<number>) => {
  setInterval(() => self.postMessage(null), data);
};
