# iris-assistant

[Iris](https://github.com/themagnusv/iris-assistant) is a little cat who lives in your web app and shows people how to
use it: she answers from your guide and points at the real buttons, step by step. This package is the character — a
React component and a framework-free `/core`. Her brain is the `iris-assistant` Python package.

```sh
npm install iris-assistant
```

```tsx
import { Iris } from 'iris-assistant';
import { assistantTarget, httpTransport } from 'iris-assistant/core';
import 'iris-assistant/style.css';

<button ref={assistantTarget('new-note')}>New note</button>
<Iris transport={httpTransport()} />
```

AGPL-3.0, with a commercial license available: contact@velikiy.dev.
