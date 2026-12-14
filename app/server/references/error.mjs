/** A request that cannot be done, with the HTTP status and a short code. */
export class ImageGenError extends Error{
  constructor(status,message,code='failed'){super(message);this.name='ImageGenError';this.status=status;this.code=code;}
}
