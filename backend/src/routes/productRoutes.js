const express = require('express');
const { getProducts, createProduct, updateProduct } = require('../controllers/productController');

const router = express.Router();

// Getting a list of products
router.get('/', getProducts);

// Creating a product in Shopify store
router.post('/', createProduct);

// Updating product details, variant pricing & inventory
router.put('/:id', updateProduct);

module.exports = router;
