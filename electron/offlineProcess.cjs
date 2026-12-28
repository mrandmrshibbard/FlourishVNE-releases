const denied = () => { throw new Error('A build component attempted a network request. Import / repair the matching local build-tools pack, then retry.'); };
for (const name of ['http', 'https']) { const module = require(name); module.get = module.request = denied; }
globalThis.fetch = denied;
