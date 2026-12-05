import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { map, Observable } from 'rxjs'

// Prisma returns money as Decimal, which JSON turns into a string. The API contract says number.
function convert(value: unknown): unknown {
  if (value instanceof Prisma.Decimal) return value.toNumber()
  if (value instanceof Date) return value
  if (Array.isArray(value)) return value.map(convert)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, convert(v)]))
  }
  return value
}

@Injectable()
export class DecimalInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map(convert))
  }
}
