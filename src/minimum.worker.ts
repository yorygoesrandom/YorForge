import {minimumQuote, type Preferences} from "./recommend";
self.onmessage = (event: MessageEvent<Preferences>) =>
  self.postMessage(minimumQuote(event.data));
