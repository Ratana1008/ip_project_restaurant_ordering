import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { CategoriesModule } from './categories/categories.module'
import { MenuItemsModule } from './menu-items/menu-items.module'
import { OrdersModule } from './orders/orders.module'
import { JwtAuthGuard } from './common/jwt-auth.guard'
import { RolesGuard } from './common/roles.guard'
import { DecimalInterceptor } from './common/decimal.interceptor'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CategoriesModule,
    MenuItemsModule,
    OrdersModule,
  ],
  providers: [
    // Order matters: the JWT guard sets request.user, then the roles guard reads it.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: DecimalInterceptor },
  ],
})
export class AppModule {}
