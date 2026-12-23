export class GroceryError extends Error {
  constructor(code, message, context = {}, cause) {
    super(message, { cause });
    this.name = 'GroceryError';
    this.code = code;
    this.retailer = context.retailer ?? null;
    this.operation = context.operation ?? null;
    this.status = context.status ?? null;
  }
}
