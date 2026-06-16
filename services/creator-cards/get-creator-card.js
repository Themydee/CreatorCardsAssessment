const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCardMessages = require('@app/messages/creator-card');
const CreatorCardRepository = require('@app/repository/creator-cards');

const spec = `root {
  slug string<trim|minLength:1>
  access_code? string<trim>
 }`;

const parsedSpec = validator.parse(spec);

function serializeCard(doc) {
  return {
    id: doc._id,
    title: doc.title,
    description: doc.description || null,
    slug: doc.slug,
    creator_reference: doc.creator_reference,
    links: doc.links || [],
    service_rates: doc.service_rates || null,
    status: doc.status,
    access_type: doc.access_type,
    created: doc.created,
    updated: doc.updated,
    deleted: doc.deleted || null,
  };
}

async function getCreatorCard(serviceData, options = {}) {
  let response;

  // Sanitize input payload by removing null optional fields
  const sanitized = { ...serviceData };
  if (sanitized.access_code === null || sanitized.access_code === undefined) {
    delete sanitized.access_code;
  }

  const data = validator.validate(sanitized, parsedSpec);

  try {
    // Find card by slug (only non-deleted)
    const card = await CreatorCardRepository.findOne({ query: { slug: data.slug, deleted: null } });

    // Rule 1: Card not found
    if (!card) {
      throwAppError(CreatorCardMessages.CARD_NOT_FOUND, 'NF01');
    }

    // Rule 2: Draft card
    if (card.status === 'draft') {
      throwAppError(CreatorCardMessages.CARD_IS_DRAFT, 'NF02');
    }

    // Rule 3 & 4: Private card access
    if (card.access_type === 'private') {
      if (!data.access_code) {
        throwAppError(CreatorCardMessages.CARD_IS_PRIVATE, 'AC03');
      }
      if (data.access_code !== card.access_code) {
        throwAppError(CreatorCardMessages.INVALID_ACCESS_CODE, 'AC04');
      }
    }

    // access_code is never returned in retrieval
    response = serializeCard(card);
  } catch (error) {
    appLogger.errorX(error, 'get-creator-card-error');
    throw error;
  }

  return response;
}

module.exports = getCreatorCard;
