import { recommend, type Preferences } from "./recommend";
self.onmessage = (event: MessageEvent<Preferences>) =>
  self.postMessage(recommend(event.data));
