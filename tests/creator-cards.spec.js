const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const axios = require('axios');
const { expect } = require('chai');

let mongoServer;
let client;

describe('Creator Cards Microservice API Integration Tests', () => {
  before(async function () {
    this.timeout(20000); // Allow time for MongoMemoryServer download/spinup

    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();

    process.env.MONGODB_URI = uri;
    process.env.PORT = '3001';
    process.env.LOG_APP_REQUEST = '0';
    process.env.CAN_LOG_ENDPOINT_INFORMATION = '0';

    // require bootstrap to start the server
    require('../bootstrap');

    // Wait for Express server to bind and mongoose to connect
    await new Promise((resolve) => setTimeout(resolve, 2000));

    client = axios.create({
      baseURL: 'http://localhost:3001',
      validateStatus: () => true,
    });
  });

  after(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  // Test Case 1 - Full creation
  it('Test Case 1: should successfully create a public published creator card', async () => {
    const res = await client.post('/creator-cards', {
      title: 'George Cooks',
      description: 'Weekly cooking podcast',
      slug: 'george-cooks',
      creator_reference: 'crt_8f2k1m9x4p7w3q5z',
      links: [{ title: 'YouTube', url: 'https://youtube.com/@georgecooks' }],
      service_rates: {
        currency: 'NGN',
        rates: [{ name: 'IG Story Post', description: 'One story mention', amount: 5000000 }],
      },
      status: 'published',
    });

    expect(res.status).to.equal(200);
    expect(res.data.status).to.equal('success');
    expect(res.data.data).to.have.property('id');
    expect(res.data.data).to.not.have.property('_id');
    expect(res.data.data.slug).to.equal('george-cooks');
    expect(res.data.data.access_type).to.equal('public');
    expect(res.data.data.access_code).to.be.null;
  });

  // Test Case 2 - Slug auto-generation
  it('Test Case 2: should auto-generate slug from title if omitted', async () => {
    const res = await client.post('/creator-cards', {
      title: 'Ada Designs Things',
      creator_reference: 'crt_a1b2c3d4e5f6g7h8',
      status: 'published',
    });

    expect(res.status).to.equal(200);
    expect(res.data.data.slug).to.equal('ada-designs-things');
    expect(res.data.data.description).to.be.null;
    expect(res.data.data.links).to.deep.equal([]);
    expect(res.data.data.service_rates).to.be.null;
  });

  // Test Case 3 - Private card creation
  it('Test Case 3: should successfully create a private card with access code', async () => {
    const res = await client.post('/creator-cards', {
      title: 'VIP Rate Card',
      creator_reference: 'crt_x9y8z7w6v5u4t3s2',
      status: 'published',
      access_type: 'private',
      access_code: 'A1B2C3',
    });

    expect(res.status).to.equal(200);
    expect(res.data.data.access_type).to.equal('private');
    expect(res.data.data.access_code).to.equal('A1B2C3');
  });

  // Test Case 4 - Retrieving a public published card
  it('Test Case 4: should retrieve public published card and not expose _id or access_code', async () => {
    const res = await client.get('/creator-cards/george-cooks');

    expect(res.status).to.equal(200);
    expect(res.data.status).to.equal('success');
    expect(res.data.data.id).to.be.a('string');
    expect(res.data.data).to.not.have.property('_id');
    expect(res.data.data).to.not.have.property('access_code');
    expect(res.data.data.title).to.equal('George Cooks');
  });

  // Test Case 5 - Retrieving a private card with correct pin
  it('Test Case 5: should retrieve private card with correct access_code and not return it in the response', async () => {
    const res = await client.get('/creator-cards/vip-rate-card?access_code=A1B2C3');

    expect(res.status).to.equal(200);
    expect(res.data.status).to.equal('success');
    expect(res.data.data).to.not.have.property('access_code');
    expect(res.data.data.title).to.equal('VIP Rate Card');
  });

  // Test Case 6 - Deleting a card
  it('Test Case 6: should successfully delete a card with matching creator_reference', async () => {
    const res = await client.delete('/creator-cards/ada-designs-things', {
      data: {
        creator_reference: 'crt_a1b2c3d4e5f6g7h8',
      },
    });

    expect(res.status).to.equal(200);
    expect(res.data.status).to.equal('success');
    expect(res.data.data.slug).to.equal('ada-designs-things');
    expect(res.data.data.deleted).to.be.a('number');
  });

  // Test Case 7 - Duplicate slug
  it('Test Case 7: should reject duplicate slug with SL02 error', async () => {
    const res = await client.post('/creator-cards', {
      title: 'Another George',
      slug: 'george-cooks',
      creator_reference: 'crt_m1n2b3v4c5x6z7l8',
      status: 'published',
    });

    expect(res.status).to.equal(400);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('SL02');
  });

  // Test Case 8 - Missing access_code on private card
  it('Test Case 8: should reject private card without access_code with AC01 error', async () => {
    const res = await client.post('/creator-cards', {
      title: 'Secret Card',
      creator_reference: 'crt_q1w2e3r4t5y6u7i8',
      status: 'published',
      access_type: 'private',
    });

    expect(res.status).to.equal(400);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('AC01');
  });

  // Test Case 9 - access_code on a public card
  it('Test Case 9: should reject public card with access_code with AC05 error', async () => {
    const res = await client.post('/creator-cards', {
      title: 'Public Card',
      creator_reference: 'crt_q1w2e3r4t5y6u7i8',
      status: 'published',
      access_type: 'public',
      access_code: 'A1B2C3',
    });

    expect(res.status).to.equal(400);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('AC05');
  });

  // Test Case 10 - Framework validation failure
  it('Test Case 10: should return 400 on framework validation failure (e.g. invalid status)', async () => {
    const res = await client.post('/creator-cards', {
      title: 'Bad Status Card',
      creator_reference: 'crt_q1w2e3r4t5y6u7i8',
      status: 'archived',
    });

    expect(res.status).to.equal(400);
    expect(res.data.status).to.equal('error');
  });

  // Test Case 11 - Retrieving a non-existent card
  it('Test Case 11: should return 404 NF01 when retrieving non-existent slug', async () => {
    const res = await client.get('/creator-cards/does-not-exist-123');

    expect(res.status).to.equal(404);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('NF01');
  });

  // Test Case 12 - Retrieving a draft card
  it('Test Case 12: should return 404 NF02 when retrieving a draft card', async () => {
    // First create a draft card
    const createRes = await client.post('/creator-cards', {
      title: 'My Draft Card',
      slug: 'my-draft-card',
      creator_reference: 'crt_draft12345678901', // exactly 20 chars
      status: 'draft',
    });
    expect(createRes.status).to.equal(200);

    const getRes = await client.get('/creator-cards/my-draft-card');
    expect(getRes.status).to.equal(404);
    expect(getRes.data.status).to.equal('error');
    expect(getRes.data.code).to.equal('NF02');
  });

  // Test Case 13 - Retrieving a private card without a pin
  it('Test Case 13: should return 403 AC03 when retrieving private card without access_code', async () => {
    const res = await client.get('/creator-cards/vip-rate-card');

    expect(res.status).to.equal(403);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('AC03');
  });

  // Test Case 14 - Retrieving a private card with a wrong pin
  it('Test Case 14: should return 403 AC04 when retrieving private card with wrong access_code', async () => {
    const res = await client.get('/creator-cards/vip-rate-card?access_code=WRONG1');

    expect(res.status).to.equal(403);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('AC04');
  });

  // Test Case 15 - Deleting a non-existent card
  it('Test Case 15: should return 404 NF01 when deleting a non-existent card', async () => {
    const res = await client.delete('/creator-cards/does-not-exist-123', {
      data: {
        creator_reference: 'crt_q1w2e3r4t5y6u7i8',
      },
    });

    expect(res.status).to.equal(404);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('NF01');
  });

  // Test Case 16 - Retrieving a deleted card
  it('Test Case 16: should return 404 NF01 when retrieving a deleted card', async () => {
    const res = await client.get('/creator-cards/ada-designs-things');

    expect(res.status).to.equal(404);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('NF01');
  });

  // Custom Security Check: Deletion mismatched creator_reference
  it('Security Check: should reject deletion with mismatched creator_reference', async () => {
    const res = await client.delete('/creator-cards/george-cooks', {
      data: {
        creator_reference: 'crt_mismatched_ref_1', // exactly 20 chars
      },
    });

    expect(res.status).to.equal(404);
    expect(res.data.status).to.equal('error');
    expect(res.data.code).to.equal('NF01');

    // Confirm that george-cooks was NOT deleted and is still retrievable
    const getRes = await client.get('/creator-cards/george-cooks');
    expect(getRes.status).to.equal(200);
  });
});
