#!/usr/bin/env npx tsx

import { db } from "./db";
import { dailyTransactions, partners } from "@shared/schema";
import { eq, isNull } from "drizzle-orm";
import { convertRubToUsd, getExchangeRateInfo } from "./currency-service";
import { Decimal } from 'decimal.js';

/**
 * Скрипт миграции данных с рублей на доллары
 * 
 * Этот скрипт:
 * 1. Находит все существующие транзакции без валютных метаданных
 * 2. Конвертирует суммы из рублей в доллары по текущему курсу
 * 3. Сохраняет исходные суммы и курс конвертации
 */

async function migrateRublesToDollars() {
  console.log('🔄 Начинаем миграцию валютных данных...');
  
  try {
    // Получаем текущий курс для миграции
    const rateInfo = await getExchangeRateInfo();
    console.log(`💱 Текущий курс USD/RUB: ${rateInfo.rate} (источник: ${rateInfo.source})`);
    console.log(`📅 Последнее обновление: ${rateInfo.lastUpdated.toLocaleString('ru-RU')}`);
    
    // ✅ ИСПРАВЛЕНО: Используем isNull() для правильного сравнения с null
    const existingTransactions = await db
      .select()
      .from(dailyTransactions)
      .where(isNull(dailyTransactions.originalCurrency));
    
    console.log(`📊 Найдено ${existingTransactions.length} транзакций для миграции`);
    
    if (existingTransactions.length === 0) {
      console.log('✅ Все транзакции уже мигрированы!');
      return;
    }
    
    let migratedCount = 0;
    let totalOriginalRub = 0;
    let totalConvertedUsd = 0;
    
    // Обрабатываем транзакции пакетами
    for (const transaction of existingTransactions) {
      try {
        // ✅ ИСПРАВЛЕНО: Используем Decimal.js для точного парсинга финансовых данных
        const originalRubAmountDecimal = new Decimal(transaction.amount);
        const originalRubAmount = originalRubAmountDecimal.toNumber();
        totalOriginalRub += originalRubAmount;
        
        // Конвертируем в доллары
        const usdAmount = await convertRubToUsd(originalRubAmount);
        totalConvertedUsd += usdAmount;
        
        // Обновляем транзакцию с новыми данными
        await db
          .update(dailyTransactions)
          .set({
            amount: usdAmount.toString(), // Новая сумма в USD
            originalCurrency: 'RUB', // Исходная валюта - рубли
            originalAmount: originalRubAmount.toString(), // Исходная сумма в рублях
            exchangeRate: rateInfo.rate.toString() // Курс конвертации
          })
          .where(eq(dailyTransactions.id, transaction.id));
        
        migratedCount++;
        
        // Логируем прогресс каждые 10 транзакций
        if (migratedCount % 10 === 0) {
          console.log(`⏳ Обработано ${migratedCount}/${existingTransactions.length} транзакций...`);
        }
        
      } catch (error) {
        console.error(`❌ Ошибка при обработке транзакции ID ${transaction.id}:`, error);
      }
    }
    
    console.log('\n📈 Результаты миграции:');
    console.log(`✅ Успешно мигрировано: ${migratedCount} транзакций`);
    console.log(`💰 Общая сумма в рублях: ${totalOriginalRub.toLocaleString('ru-RU')} ₽`);
    console.log(`💵 Общая сумма в долларах: ${totalConvertedUsd.toLocaleString('en-US')} $`);
    console.log(`📊 Использованный курс: ${rateInfo.rate} RUB/USD`);
    
    // Также обновляем данные партнеров (доходы и расходы)
    await migratePartnerData(rateInfo.rate);
    
  } catch (error) {
    console.error('💥 Критическая ошибка миграции:', error);
    process.exit(1);
  }
}

/**
 * Миграция финансовых данных партнеров
 */
async function migratePartnerData(exchangeRate: number) {
  console.log('\n🔄 Миграция данных партнеров...');
  
  try {
    const allPartners = await db.select().from(partners);
    console.log(`👥 Найдено ${allPartners.length} партнеров для миграции`);
    
    for (const partner of allPartners) {
      // ✅ ИСПРАВЛЕНО: Используем Decimal.js для точных финансовых расчетов
      const exchangeRateDecimal = new Decimal(exchangeRate);
      
      const activeIncomeDecimal = new Decimal(partner.activeIncome || '0');
      const activeIncomeUsd = activeIncomeDecimal.dividedBy(exchangeRateDecimal);
      
      const passiveIncomeDecimal = new Decimal(partner.passiveIncome || '0');
      const passiveIncomeUsd = passiveIncomeDecimal.dividedBy(exchangeRateDecimal);
      
      const investmentReturnsDecimal = new Decimal(partner.investmentReturns || '0');
      const investmentReturnsUsd = investmentReturnsDecimal.dividedBy(exchangeRateDecimal);
      
      const basicExpensesDecimal = new Decimal(partner.basicExpenses || '0');
      const basicExpensesUsd = basicExpensesDecimal.dividedBy(exchangeRateDecimal);
      
      const personalExpensesDecimal = new Decimal(partner.personalExpenses || '0');
      const personalExpensesUsd = personalExpensesDecimal.dividedBy(exchangeRateDecimal);
      
      const investmentsDecimal = new Decimal(partner.investments || '0');
      const investmentsUsd = investmentsDecimal.dividedBy(exchangeRateDecimal);
      
      await db
        .update(partners)
        .set({
          // ✅ ИСПРАВЛЕНО: Точное округление через Decimal.js
          activeIncome: activeIncomeUsd.toDecimalPlaces(2).toString(),
          passiveIncome: passiveIncomeUsd.toDecimalPlaces(2).toString(),
          investmentReturns: investmentReturnsUsd.toDecimalPlaces(2).toString(),
          basicExpenses: basicExpensesUsd.toDecimalPlaces(2).toString(),
          personalExpenses: personalExpensesUsd.toDecimalPlaces(2).toString(),
          investments: investmentsUsd.toDecimalPlaces(2).toString(),
        })
        .where(eq(partners.id, partner.id));
      
      console.log(`✅ Партнер "${partner.name}" - данные конвертированы в USD`);
    }
    
  } catch (error) {
    console.error('❌ Ошибка при миграции данных партнеров:', error);
  }
}

// Запускаем миграцию если файл запущен напрямую
if (import.meta.url.endsWith('migrate-currency.ts')) {
  migrateRublesToDollars()
    .then(() => {
      console.log('\n🎉 Миграция валют завершена успешно!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Миграция завершилась с ошибкой:', error);
      process.exit(1);
    });
}