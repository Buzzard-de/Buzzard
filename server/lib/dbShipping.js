const { quoteCountryShipping } = require("./commerce/countryShippingQuote");

function calculateShipping(country, weight, subtotal) {
  const quote = quoteCountryShipping({
    country,
    methodId: "standard",
    subtotal,
    weightKg: weight,
  });
  if (quote.blocked || quote.price == null) return null;
  return quote.price;
}

module.exports = {
  calculateShipping,
};
