import { Module } from '@nestjs/common'
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { CategoriesModule } from './categories/categories.module'
import { MenuItemsModule } from './menu-items/menu-items.module'
import { OrdersModule } from './orders/orders.module'
import { AuthGuard } from './common/auth.guard'
import { RolesGuard } from './common/roles.guard'
import { DecimalInterceptor } from './common/decimal.interceptor'

@Module({
  imports: [PrismaModule, AuthModule, CategoriesModule, MenuItemsModule, OrdersModule],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: DecimalInterceptor },
  ],
})
export class AppModule {}
