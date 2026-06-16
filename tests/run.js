const Mocha = require('mocha');
const path = require('path');

const mocha = new Mocha({
  timeout: 20000,
});

mocha.addFile(path.join(__dirname, 'creator-cards.spec.js'));

mocha.run((failures) => {
  process.exit(failures ? 1 : 0);
});
