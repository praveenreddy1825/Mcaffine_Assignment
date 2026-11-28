const {
  fetchProducts,
  createProduct: createProductService,
  updateProduct: updateProductService,
} = require('../services/shopifyService');

const VALID_STATUSES = ['ACTIVE', 'DRAFT', 'ARCHIVED'];

// Controller for get Products
async function getProducts(req, res, next) {
  try {
    let { first = 10, after, status } = req.query;

    // Validating 'first' parameter
    const parsedFirst = parseInt(first, 10);
    if (isNaN(parsedFirst) || parsedFirst < 1 || parsedFirst > 250) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PARAMETER',
          message: "Query parameter 'first' must be an integer between 1 and 250.",
        },
      });
    }

    // Validating 'status' parameter if provided
    if (status) {
      status = status.toUpperCase();
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_STATUS_FILTER',
            message: `Query parameter 'status' must be one of: ${VALID_STATUSES.join(', ')}.`,
          },
        });
      }
    }

    // Validating 'after' parameter if provided
    if (after && (typeof after !== 'string' || after.trim() === '')) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_CURSOR',
          message: "Query parameter 'after' must be a valid cursor string.",
        },
      });
    }

    const result = await fetchProducts({
      first: parsedFirst,
      after: after || null,
      status: status || null,
    });

    return res.status(200).json({
      success: true,
      products: result.products,
      pageInfo: {
        hasNextPage: result.pageInfo.hasNextPage,
        hasPreviousPage: result.pageInfo.hasPreviousPage,
        startCursor: result.pageInfo.startCursor,
        endCursor: result.pageInfo.endCursor,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Controller for Product Creation
async function createProduct(req, res, next) {
  try {
    const body = req.body || {};
    const { title, descriptionHtml, description, vendor, productType, tags, status, price, compareAtPrice, initialInventory } = body;

    // Validating title (mandatory)
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: "Field 'title' is required and must be a non-empty string.",
        },
      });
    }

    // Validating status if provided
    if (status) {
      const normalizedStatus = status.toUpperCase();
      if (!VALID_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Field 'status' must be one of: ${VALID_STATUSES.join(', ')}.`,
          },
        });
      }
    }

    // Validating price if provided
    if (price !== undefined && price !== null) {
      const parsedPrice = parseFloat(price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: "Field 'price' must be a non-negative number.",
          },
        });
      }
    }

    // Validating inventory 
    if (initialInventory !== undefined && initialInventory !== null) {
      const parsedInv = parseInt(initialInventory, 10);
      if (isNaN(parsedInv) || parsedInv < 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: "Field 'initialInventory' must be a non-negative integer.",
          },
        });
      }
    }

    // Validating tags if provided
    if (tags !== undefined && !Array.isArray(tags)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: "Field 'tags' must be an array of strings.",
        },
      });
    }

    const createdProduct = await createProductService({
      title: title.trim(),
      descriptionHtml: descriptionHtml || description || '',
      vendor: vendor ? String(vendor).trim() : '',
      productType: productType ? String(productType).trim() : '',
      tags: tags || [],
      status: status || 'ACTIVE',
      price: price !== undefined && price !== null ? parseFloat(price) : undefined,
      compareAtPrice: compareAtPrice !== undefined && compareAtPrice !== null ? parseFloat(compareAtPrice) : undefined,
      initialInventory: initialInventory !== undefined && initialInventory !== null ? parseInt(initialInventory, 10) : undefined,
    });

    return res.status(201).json({
      success: true,
      message: 'Product created successfully in Shopify store.',
      product: createdProduct,
    });
  } catch (err) {
    if (err.code === 'USER_ERROR') {
      return res.status(422).json({
        success: false,
        error: {
          code: 'SHOPIFY_USER_ERROR',
          message: err.message,
          userErrors: err.userErrors,
        },
      });
    }
    next(err);
  }
}

// Controller for Update Product
async function updateProduct(req, res, next) {
  try {
    const { id } = req.params;

    if (!id || typeof id !== 'string' || id.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ID',
          message: 'Product ID parameter is required.',
        },
      });
    }

    const body = req.body || {};

    if (Object.keys(body).length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'EMPTY_BODY',
          message: 'At least one field to update must be provided in request body.',
        },
      });
    }

    // Validating status
    if (body.status) {
      const normalizedStatus = String(body.status).toUpperCase();
      if (!VALID_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Field 'status' must be one of: ${VALID_STATUSES.join(', ')}.`,
          },
        });
      }
    }

    // Validate price
    if (body.price !== undefined && body.price !== null) {
      const parsedPrice = parseFloat(body.price);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: "Field 'price' must be a non-negative number.",
          },
        });
      }
    }

    // Validate inventory
    if (body.inventoryQuantity !== undefined && body.inventoryQuantity !== null) {
      const parsedInv = parseInt(body.inventoryQuantity, 10);
      if (isNaN(parsedInv) || parsedInv < 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: "Field 'inventoryQuantity' must be a non-negative integer.",
          },
        });
      }
    }

    // Validate tags
    if (body.tags !== undefined && !Array.isArray(body.tags)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: "Field 'tags' must be an array of strings.",
        },
      });
    }

    const updatedProduct = await updateProductService(id, body);

    return res.status(200).json({
      success: true,
      message: 'Product updated successfully in Shopify store.',
      product: updatedProduct,
    });
  } catch (err) {
    if (err.code === 'NOT_FOUND') {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: err.message,
        },
      });
    }
    if (err.code === 'USER_ERROR') {
      return res.status(422).json({
        success: false,
        error: {
          code: 'SHOPIFY_USER_ERROR',
          message: err.message,
          userErrors: err.userErrors,
        },
      });
    }
    next(err);
  }
}

module.exports = {
  getProducts,
  createProduct,
  updateProduct,
};
