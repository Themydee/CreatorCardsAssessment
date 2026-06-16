const { createConnection } = require('@app-core/mongoose');
const CreatorCardRepository = require('@app/repository/creator-cards');
require('dotenv').config();

(async () => {
  await createConnection({ uri: process.env.MONGODB_URI });
  
  const allCards = await CreatorCardRepository.findMany({ query: {} });
  console.log('--- ALL CARDS IN DB ---');
  console.log(JSON.stringify(allCards, null, 2));

  const slugQueryWithNull = await CreatorCardRepository.findOne({ query: { slug: 'george-cooks', deleted: null } });
  console.log('--- QUERY WITH DELETED: NULL ---', slugQueryWithNull);

  const slugQueryWithoutNull = await CreatorCardRepository.findOne({ query: { slug: 'george-cooks' } });
  console.log('--- QUERY WITHOUT DELETED ---', slugQueryWithoutNull);

  process.exit(0);
})();
