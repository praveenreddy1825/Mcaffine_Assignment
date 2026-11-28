const config = require('../config/env');
const authManager = require('./shopifyAuth');

const PRODUCTS_QUERY = `
  query GetProducts($first: Int!, $after: String, $query: String) {
    products(first: $first, after: $after, query: $query) {
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
      }
      edges {
        cursor
        node {
          id
          title
          descriptionHtml
          status
          vendor
          productType
          tags
          variants(first: 20) {
            edges {
              node {
                id
                title
                price
                compareAtPrice
                sku
                inventoryItem {
                  id
                  tracked
                }
                inventoryQuantity
              }
            }
          }
        }
      }
    }
  }
`;

const SINGLE_PRODUCT_QUERY = `
  query GetProductById($id: ID!) {
    product(id: $id) {
      id
      title
      descriptionHtml
      status
      vendor
      productType
      tags
      variants(first: 20) {
        edges {
          node {
            id
            title
            price
            compareAtPrice
            sku
            inventoryItem {
              id
              tracked
            }
            inventoryQuantity
          }
        }
      }
    }
  }
`;

const PRODUCT_CREATE_MUTATION = `
  mutation ProductCreate($input: ProductInput!) {
    productCreate(input: $input) {
      product {
        id
        title
        descriptionHtml
        status
        vendor
        productType
        tags
        variants(first: 20) {
          edges {
            node {
              id
              title
              price
              compareAtPrice
              sku
              inventoryItem {
                id
                tracked
              }
            }
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const PRODUCT_UPDATE_MUTATION = `
  mutation ProductUpdate($input: ProductInput!) {
    productUpdate(input: $input) {
      product {
        id
        title
        descriptionHtml
        status
        vendor
        productType
        tags
        updatedAt
        variants(first: 20) {
          edges {
            node {
              id
              title
              price
              compareAtPrice
              sku
              inventoryItem {
                id
                tracked
              }
              inventoryQuantity
            }
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const PRODUCT_VARIANTS_BULK_UPDATE_MUTATION = `
  mutation ProductVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
    productVariantsBulkUpdate(productId: $productId, variants: $variants) {
      productVariants {
        id
        title
        price
        compareAtPrice
        sku
        inventoryItem {
          id
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const PRIMARY_LOCATION_QUERY = `
  query GetLocations {
    locations(first: 1) {
      edges {
        node {
          id
          name
          isActive
        }
      }
    }
  }
`;

const INVENTORY_SET_QUANTITIES_MUTATION = `
  mutation InventorySetQuantities($input: InventorySetQuantitiesInput!) {
    inventorySetQuantities(input: $input) {
      inventoryAdjustmentGroup {
        reason
        changes {
          name
          delta
          quantityAfterChange
          item {
            id
          }
          location {
            id
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

//Normalize input ID into a standard Shopify Global ID (GID).
function toShopifyProductGid(id) {
  if (!id) return null;
  const strId = String(id).trim();
  if (strId.startsWith('gid://shopify/Product/')) {
    return strId;
  }
  return `gid://shopify/Product/${strId}`;
}

//Executes a GraphQL request to Shopify Admin API.
//Handling rate-limiting (429), throttling, authentication errors, and retries.
async function executeGraphQL(query, variables = {}) {
  const { shopDomain, apiVersion } = config.shopify;
  const endpoint = `https://${shopDomain}/admin/api/${apiVersion}/graphql.json`;

  const maxRetries = 3;
  let attempt = 0;

  while (attempt < maxRetries) {
    attempt++;
    const token = await authManager.getValidAccessToken();

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': token,
        },
        body: JSON.stringify({ query, variables }),
      });

      //  Handling 429 Throttling
      if (response.status === 429) {
        const retryAfter = parseFloat(response.headers.get('Retry-After') || '2');
        console.warn(`[Shopify GraphQL] Rate limited (429). Retrying after ${retryAfter}s (attempt ${attempt}/${maxRetries})...`);
        await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
        continue;
      }

      // Handling 401/403 Invalid Token
      if (response.status === 401 || response.status === 403) {
        authManager.clearToken();
        const errText = await response.text();
        console.error(`[Shopify GraphQL] Authentication rejected (${response.status})`);
        throw new Error(`Shopify API authentication failed (${response.status}): ${errText}`);
      }

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Shopify API responded with HTTP ${response.status}: ${errText}`);
      }

      const json = await response.json();

      if (json.errors && json.errors.length > 0) {
        const errorMessages = json.errors.map((e) => e.message).join('; ');
        throw new Error(`Shopify GraphQL Execution Error: ${errorMessages}`);
      }

      return json.data;
    } catch (err) {
      if (attempt >= maxRetries || err.message.includes('authentication failed') || err.message.includes('Shopify GraphQL Execution Error')) {
        throw err;
      }
      console.warn(`[Shopify GraphQL] Network/execution error on attempt ${attempt}: ${err.message}. Retrying...`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

//Fetching products from Shopify Admin GraphQL.
async function fetchProducts({ first = 10, after = null, status = null }) {
  let queryFilter = '';
  if (status) {
    queryFilter = `status:${status.toUpperCase()}`;
  }

  const variables = {
    first: parseInt(first, 10),
    after: after || null,
    query: queryFilter || null,
  };

  const data = await executeGraphQL(PRODUCTS_QUERY, variables);
  const productsConnection = data?.products;

  const products = (productsConnection?.edges || []).map((edge) => {
    const node = edge.node;
    return {
      cursor: edge.cursor,
      id: node.id,
      title: node.title,
      description: node.descriptionHtml || '',
      status: node.status,
      vendor: node.vendor || '',
      productType: node.productType || '',
      tags: node.tags || [],
      variants: (node.variants?.edges || []).map((vEdge) => ({
        id: vEdge.node.id,
        title: vEdge.node.title,
        price: vEdge.node.price,
        compareAtPrice: vEdge.node.compareAtPrice,
        sku: vEdge.node.sku || '',
        inventoryItemId: vEdge.node.inventoryItem?.id || null,
        inventoryQuantity: vEdge.node.inventoryQuantity,
      })),
    };
  });

  return {
    products,
    pageInfo: {
      hasNextPage: productsConnection?.pageInfo?.hasNextPage || false,
      hasPreviousPage: productsConnection?.pageInfo?.hasPreviousPage || false,
      startCursor: productsConnection?.pageInfo?.startCursor || null,
      endCursor: productsConnection?.pageInfo?.endCursor || null,
    },
  };
}

//Fetching store's primary location ID for inventory operations.
async function getPrimaryLocationId() {
  const data = await executeGraphQL(PRIMARY_LOCATION_QUERY);
  const locations = data?.locations?.edges || [];
  if (locations.length === 0) {
    throw new Error('No active inventory location found for this Shopify store.');
  }
  return locations[0].node.id;
}

//Fetching a single product by ID to retrieve variant and inventory item context.
async function getProductById(id) {
  const gid = toShopifyProductGid(id);
  const data = await executeGraphQL(SINGLE_PRODUCT_QUERY, { id: gid });
  return data?.product || null;
}

//Creating a product via GraphQL productCreate mutation.
async function createProduct({ title, descriptionHtml, vendor, productType, tags, status, price, compareAtPrice, initialInventory }) {
  const input = {
    title,
    descriptionHtml: descriptionHtml || '',
    vendor: vendor || '',
    productType: productType || '',
    tags: Array.isArray(tags) ? tags : [],
    status: status ? status.toUpperCase() : 'ACTIVE',
  };

  const data = await executeGraphQL(PRODUCT_CREATE_MUTATION, { input });
  const result = data?.productCreate;

  if (result?.userErrors && result.userErrors.length > 0) {
    const errorMsg = result.userErrors.map((e) => `${e.field.join('.')}: ${e.message}`).join(', ');
    const err = new Error(`Shopify Product Creation Error: ${errorMsg}`);
    err.code = 'USER_ERROR';
    err.userErrors = result.userErrors;
    throw err;
  }

  const createdProduct = result?.product;
  let variants = (createdProduct.variants?.edges || []).map((vEdge) => ({
    id: vEdge.node.id,
    title: vEdge.node.title,
    price: vEdge.node.price,
    compareAtPrice: vEdge.node.compareAtPrice,
    sku: vEdge.node.sku,
    inventoryItemId: vEdge.node.inventoryItem?.id || null,
  }));

  const defaultVariantId = variants[0]?.id;
  if (defaultVariantId && (price !== undefined && price !== null)) {
    try {
      const variantUpdateData = await executeGraphQL(PRODUCT_VARIANTS_BULK_UPDATE_MUTATION, {
        productId: createdProduct.id,
        variants: [
          {
            id: defaultVariantId,
            price: String(price),
            compareAtPrice: compareAtPrice ? String(compareAtPrice) : null,
          },
        ],
      });

      const updatedVariants = variantUpdateData?.productVariantsBulkUpdate?.productVariants;
      if (updatedVariants && updatedVariants.length > 0) {
        variants[0].price = updatedVariants[0].price;
        variants[0].compareAtPrice = updatedVariants[0].compareAtPrice;
      }
    } catch (variantErr) {
      console.warn('[Variant Pricing Warning] Failed to update variant price:', variantErr.message);
    }
  }

  return {
    id: createdProduct.id,
    title: createdProduct.title,
    description: createdProduct.descriptionHtml,
    status: createdProduct.status,
    vendor: createdProduct.vendor,
    productType: createdProduct.productType,
    tags: createdProduct.tags,
    variants,
  };
}

//Updating an existing product, variant pricing, and inventory quantities.
async function updateProduct(id, updates = {}) {
  const gid = toShopifyProductGid(id);

  // Check if product exists and fetch current variant & inventory metadata
  const existingProduct = await getProductById(gid);
  if (!existingProduct) {
    const err = new Error(`Product with ID '${id}' was not found in your Shopify store.`);
    err.code = 'NOT_FOUND';
    err.statusCode = 404;
    throw err;
  }

  const { title, descriptionHtml, description, vendor, productType, tags, status, price, compareAtPrice, sku, inventoryQuantity, locationId } = updates;

  // Updating core product fields if provided
  const productInput = { id: gid };
  let hasCoreUpdates = false;

  if (title !== undefined) { productInput.title = title.trim(); hasCoreUpdates = true; }
  if (descriptionHtml !== undefined || description !== undefined) { productInput.descriptionHtml = descriptionHtml || description; hasCoreUpdates = true; }
  if (vendor !== undefined) { productInput.vendor = vendor.trim(); hasCoreUpdates = true; }
  if (productType !== undefined) { productInput.productType = productType.trim(); hasCoreUpdates = true; }
  if (tags !== undefined) { productInput.tags = Array.isArray(tags) ? tags : []; hasCoreUpdates = true; }
  if (status !== undefined) { productInput.status = status.toUpperCase(); hasCoreUpdates = true; }

  let updatedProduct = existingProduct;

  if (hasCoreUpdates) {
    const updateData = await executeGraphQL(PRODUCT_UPDATE_MUTATION, { input: productInput });
    const updateResult = updateData?.productUpdate;

    if (updateResult?.userErrors && updateResult.userErrors.length > 0) {
      const errorMsg = updateResult.userErrors.map((e) => `${e.field.join('.')}: ${e.message}`).join(', ');
      const err = new Error(`Shopify Product Update Error: ${errorMsg}`);
      err.code = 'USER_ERROR';
      err.userErrors = updateResult.userErrors;
      throw err;
    }

    if (updateResult?.product) {
      updatedProduct = updateResult.product;
    }
  }

  // Updating variant fields (price, compareAtPrice, sku) if provided
  const primaryVariant = updatedProduct.variants?.edges?.[0]?.node;
  let variantUpdateResult = null;

  if (primaryVariant && (price !== undefined || compareAtPrice !== undefined || sku !== undefined)) {
    const variantInput = { id: primaryVariant.id };
    if (price !== undefined) variantInput.price = String(price);
    if (compareAtPrice !== undefined) variantInput.compareAtPrice = compareAtPrice ? String(compareAtPrice) : null;
    if (sku !== undefined) variantInput.sku = String(sku);

    const variantData = await executeGraphQL(PRODUCT_VARIANTS_BULK_UPDATE_MUTATION, {
      productId: gid,
      variants: [variantInput],
    });

    const vResult = variantData?.productVariantsBulkUpdate;
    if (vResult?.userErrors && vResult.userErrors.length > 0) {
      console.warn('[Variant Update Warning]:', vResult.userErrors);
    } else if (vResult?.productVariants?.length > 0) {
      variantUpdateResult = vResult.productVariants[0];
      primaryVariant.price = variantUpdateResult.price;
      primaryVariant.compareAtPrice = variantUpdateResult.compareAtPrice;
      if (variantUpdateResult.sku !== undefined) primaryVariant.sku = variantUpdateResult.sku;
    }
  }

  // Updating inventory quantity using location-aware inventorySetQuantities mutation
  let inventoryAdjustment = null;
  if (inventoryQuantity !== undefined && inventoryQuantity !== null) {
    const inventoryItemId = primaryVariant?.inventoryItem?.id;

    if (!inventoryItemId) {
      throw new Error(`Cannot update inventory: Variant '${primaryVariant?.id}' does not have an attached InventoryItem.`);
    }

    //Passing locationId or fall back to store's primary location
    const targetLocationId = locationId || await getPrimaryLocationId();

    const invInput = {
      name: 'available',
      reason: 'correction',
      quantities: [
        {
          inventoryItemId,
          locationId: targetLocationId,
          quantity: parseInt(inventoryQuantity, 10),
        },
      ],
    };

    const invData = await executeGraphQL(INVENTORY_SET_QUANTITIES_MUTATION, { input: invInput });
    const invResult = invData?.inventorySetQuantities;

    if (invResult?.userErrors && invResult.userErrors.length > 0) {
      const errorMsg = invResult.userErrors.map((e) => `${e.field.join('.')}: ${e.message}`).join(', ');
      console.warn('[Inventory Adjustment Warning]:', errorMsg);
    } else {
      inventoryAdjustment = invResult?.inventoryAdjustmentGroup;
      primaryVariant.inventoryQuantity = parseInt(inventoryQuantity, 10);
    }
  }

  //Returning a formatted response
  return {
    id: updatedProduct.id,
    title: updatedProduct.title,
    description: updatedProduct.descriptionHtml,
    status: updatedProduct.status,
    vendor: updatedProduct.vendor,
    productType: updatedProduct.productType,
    tags: updatedProduct.tags,
    updatedAt: updatedProduct.updatedAt || new Date().toISOString(),
    variants: (updatedProduct.variants?.edges || []).map((vEdge) => ({
      id: vEdge.node.id,
      title: vEdge.node.title,
      price: vEdge.node.price,
      compareAtPrice: vEdge.node.compareAtPrice,
      sku: vEdge.node.sku,
      inventoryItemId: vEdge.node.inventoryItem?.id || null,
      inventoryQuantity: vEdge.node.inventoryQuantity,
    })),
    inventoryAdjustment,
  };
}

module.exports = {
  fetchProducts,
  createProduct,
  updateProduct,
  getProductById,
  executeGraphQL,
};
