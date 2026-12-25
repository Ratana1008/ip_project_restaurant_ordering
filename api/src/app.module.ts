import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { MenuItemsModule } from './menu-items/menu-items.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { JwtAuthGuard } from './common/jwt-auth.guard.js';
import { RolesGuard } from './common/roles.guard.js';
import { DecimalInterceptor } from './common/decimal.interceptor.js';
import { validateEnv } from './config/env.validation.js';

@Module({
  imports: [
    // Reads .env, checks every value (validateEnv), and offers ConfigService everywhere
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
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
