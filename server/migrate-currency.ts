#!/usr/bin/env npx tsx

import { db } from "./db";
import { dailyTransactions, partners } from "@shared/schema";
import { eq } from "drizzle-orm";
import { convertRubToUsd, getExchangeRateInfo } from "./currency-service";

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
    
    // Получаем все транзакции без валютных метаданных (старые записи)
    const existingTransactions = await db
      .select()
      .from(dailyTransactions)
      .where(eq(dailyTransactions.originalCurrency, null));
    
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
        // Текущая сумма в базе считается рублями
        const originalRubAmount = parseFloat(transaction.amount);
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
      // Конвертируем все финансовые поля
      const activeIncomeUsd = parseFloat(partner.activeIncome || '0') / exchangeRate;
      const passiveIncomeUsd = parseFloat(partner.passiveIncome || '0') / exchangeRate;
      const investmentReturnsUsd = parseFloat(partner.investmentReturns || '0') / exchangeRate;
      const basicExpensesUsd = parseFloat(partner.basicExpenses || '0') / exchangeRate;
      const personalExpensesUsd = parseFloat(partner.personalExpenses || '0') / exchangeRate;
      const investmentsUsd = parseFloat(partner.investments || '0') / exchangeRate;
      
      await db
        .update(partners)
        .set({
          activeIncome: (Math.round(activeIncomeUsd * 100) / 100).toString(),
          passiveIncome: (Math.round(passiveIncomeUsd * 100) / 100).toString(),
          investmentReturns: (Math.round(investmentReturnsUsd * 100) / 100).toString(),
          basicExpenses: (Math.round(basicExpensesUsd * 100) / 100).toString(),
          personalExpenses: (Math.round(personalExpensesUsd * 100) / 100).toString(),
          investments: (Math.round(investmentsUsd * 100) / 100).toString(),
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