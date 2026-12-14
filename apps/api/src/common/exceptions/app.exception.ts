import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '@topdim/constants';

/**
 * Domain error with a stable machine-readable code. The message is for logs and developers;
 * clients translate the code.
 */
export class AppException extends HttpException {
  constructor(
    public readonly code: ErrorCode,
    status: HttpStatus,
    message?: string,
    public readonly fields?: Record<string, string>,
  ) {
    super({ code, message: message ?? code, fields }, status);
  }

  static notFound(code: ErrorCode = ErrorCode.NOT_FOUND, message?: string) {
    return new AppException(code, HttpStatus.NOT_FOUND, message);
  }
  static forbidden(code: ErrorCode = ErrorCode.FORBIDDEN, message?: string) {
    return new AppException(code, HttpStatus.FORBIDDEN, message);
  }
  static conflict(code: ErrorCode = ErrorCode.CONFLICT, message?: string) {
    return new AppException(code, HttpStatus.CONFLICT, message);
  }
  static badRequest(code: ErrorCode, message?: string, fields?: Record<string, string>) {
    return new AppException(code, HttpStatus.BAD_REQUEST, message, fields);
  }
  static unprocessable(code: ErrorCode, message?: string) {
    return new AppException(code, HttpStatus.UNPROCESSABLE_ENTITY, message);
  }
  static unauthorized(code: ErrorCode = ErrorCode.UNAUTHORIZED, message?: string) {
    return new AppException(code, HttpStatus.UNAUTHORIZED, message);
  }
}
