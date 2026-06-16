const validator = require('@app-core/validator');
const { throwAppError } = require('@app-core/errors');
const { ulid, randomBytes } = require('@app-core/randomness');
const { appLogger } = require('@app-core/logger');
const CreatorCardMessages = require('@app/messages/creator-card');
const CreatorCardRepository = require('@app/repository/creator-cards');

const spec = `root {
  title string<trim|minLength:3|maxLength:100>
  description? string<trim|maxLength:500>
  slug? string<trim|lengthBetween:5,50>
  creator_reference string<length:20>
  links[]? {
    title string<trim|minLength:1|maxLength:100>
    url string<trim|maxLength:200>
  }
  service_rates? {
    currency string(NGN|USD|GBP|GHS)
    rates[] {
      name string<trim|minLength:3|maxLength:100>
      description? string<trim|maxLength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string
}`;

const parsedSpec = validator.parse(spec);

function isValidSlugChars(slug) {
  const allowed = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_';
  for (let i = 0; i < slug.length; i += 1) {
    if (allowed.indexOf(slug[i]) === -1) {
      return false;
    }
  }
  return true;
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value >= 1;
}

function isAlphanumeric(str) {
  const allowed = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  for (let i = 0; i < str.length; i += 1) {
    if (allowed.indexOf(str[i]) === -1) {
      return false;
    }
  }
  return true;
}

function isValidUrl(url) {
  return url.startsWith('http://') || url.startsWith('https://');
}

function generateSlugFromTitle(title) {
  const lower = title.toLowerCase();
  const withHyphens = lower.replace(/\s+/g, '-');
  return withHyphens.replace(/[^a-z0-9\-_]/g, '');
}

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
    access_code: doc.access_code || null,
    created: doc.created,
    updated: doc.updated,
    deleted: doc.deleted || null,
  };
}

async function createCreatorCard(serviceData, options = {}) {
  let response;

  // Sanitize input payload by removing null optional fields before validation
  const sanitizedServiceData = { ...serviceData };
  const optionalFields = ['description', 'slug', 'links', 'service_rates', 'access_type', 'access_code'];
  optionalFields.forEach((field) => {
    if (sanitizedServiceData[field] === null || sanitizedServiceData[field] === undefined) {
      delete sanitizedServiceData[field];
    }
  });

  const data = validator.validate(sanitizedServiceData, parsedSpec);

  try {
    // Validate slug characters if provided
    if (data.slug && !isValidSlugChars(data.slug)) {
      throwAppError('slug may only contain letters, numbers, hyphens, and underscores', 'SPCL_VALIDATION');
    }

    // Validate URL format for links
    if (data.links && data.links.length > 0) {
      for (let i = 0; i < data.links.length; i += 1) {
        if (!isValidUrl(data.links[i].url)) {
          throwAppError(`links[${i}].url must start with http:// or https://`, 'SPCL_VALIDATION');
        }
      }
    }

    // Validate service_rates amounts are positive integers
    if (data.service_rates && data.service_rates.rates) {
      for (let i = 0; i < data.service_rates.rates.length; i += 1) {
        if (!isPositiveInteger(data.service_rates.rates[i].amount)) {
          throwAppError('service_rates.rates amount must be a positive integer', 'SPCL_VALIDATION');
        }
      }
    }

    // Business rule: access_code required for private, must NOT be on public
    const accessType = data.access_type || 'public';

    if (accessType === 'private' && !data.access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_REQUIRED, 'AC01');
    }

    if (accessType !== 'private' && data.access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_NOT_ALLOWED, 'AC05');
    }

    // Validate access_code is exactly 6 alphanumeric characters
    if (accessType === 'private' && data.access_code) {
      if (data.access_code.length !== 6 || !isAlphanumeric(data.access_code)) {
        throwAppError('access_code must be exactly 6 alphanumeric characters', 'SPCL_VALIDATION');
      }
    }

    // Handle slug
    let slug;
    if (data.slug) {
      // Check uniqueness of provided slug
      const existing = await CreatorCardRepository.findOne({ query: { slug: data.slug, deleted: null } });
      if (existing) {
        throwAppError(CreatorCardMessages.SLUG_TAKEN, 'SL02');
      }
      slug = data.slug;
    } else {
      // Auto-generate from title
      const baseSlug = generateSlugFromTitle(data.title);
      if (baseSlug.length < 5) {
        let isUnique = false;
        let candidate;
        while (!isUnique) {
          const suffix = randomBytes(6);
          candidate = `${baseSlug}-${suffix}`;
          const existing = await CreatorCardRepository.findOne({ query: { slug: candidate, deleted: null } });
          if (!existing) {
            isUnique = true;
          }
        }
        slug = candidate;
      } else {
        const existing = await CreatorCardRepository.findOne({ query: { slug: baseSlug, deleted: null } });
        if (existing) {
          let isUnique = false;
          let candidate;
          while (!isUnique) {
            const suffix = randomBytes(6);
            candidate = `${baseSlug}-${suffix}`;
            const existingSuffixed = await CreatorCardRepository.findOne({ query: { slug: candidate, deleted: null } });
            if (!existingSuffixed) {
              isUnique = true;
            }
          }
          slug = candidate;
        } else {
          slug = baseSlug;
        }
      }
    }

    const now = Date.now();
    const cardData = {
      _id: ulid(),
      title: data.title,
      description: data.description || null,
      slug,
      creator_reference: data.creator_reference,
      links: data.links || [],
      service_rates: data.service_rates || null,
      status: data.status,
      access_type: accessType,
      access_code: accessType === 'private' ? data.access_code : null,
      created: now,
      updated: now,
      deleted: null,
    };

    const created = await CreatorCardRepository.create(cardData);

    response = serializeCard(created);
  } catch (error) {
    appLogger.errorX(error, 'create-creator-card-error');
    throw error;
  }

  return response;
}

module.exports = createCreatorCard;
