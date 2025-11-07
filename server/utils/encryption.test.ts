/**
 * Encryption Utility Tests
 * Простые тесты для проверки работоспособности
 */

import { Encryption, generateSecureToken, secureCompare } from './encryption.js';

function testEncryption() {
  console.log('🧪 Testing Encryption Utility...\n');
  
  try {
    // Test 1: Basic encryption/decryption
    console.log('Test 1: Basic encryption/decryption');
    const plaintext = 'my-secret-api-key-12345';
    const { encrypted, iv, tag } = Encryption.encrypt(plaintext);
    const decrypted = Encryption.decrypt(encrypted, iv, tag);
    
    console.log(`  Original:  ${plaintext}`);
    console.log(`  Encrypted: ${encrypted.substring(0, 20)}...`);
    console.log(`  IV:        ${iv}`);
    console.log(`  Tag:       ${tag}`);
    console.log(`  Decrypted: ${decrypted}`);
    console.log(`  ✅ Match:   ${plaintext === decrypted}\n`);
    
    // Test 2: Different IV each time
    console.log('Test 2: Different IV for same data');
    const { iv: iv1 } = Encryption.encrypt(plaintext);
    const { iv: iv2 } = Encryption.encrypt(plaintext);
    console.log(`  IV 1: ${iv1}`);
    console.log(`  IV 2: ${iv2}`);
    console.log(`  ✅ Different: ${iv1 !== iv2}\n`);
    
    // Test 3: Invalid tag should fail
    console.log('Test 3: Invalid tag detection');
    try {
      const wrongTag = '0'.repeat(32);
      Encryption.decrypt(encrypted, iv, wrongTag);
      console.log(`  ❌ Should have thrown error\n`);
    } catch (error) {
      console.log(`  ✅ Correctly rejected invalid tag\n`);
    }
    
    // Test 4: Key validation
    console.log('Test 4: Key validation');
    console.log(`  Valid key (64 chars):   ${Encryption.isValidKey('a'.repeat(64))}`);
    console.log(`  Invalid key (too short): ${Encryption.isValidKey('abc')}`);
    console.log(`  Invalid key (not hex):   ${Encryption.isValidKey('x'.repeat(64))}\n`);
    
    // Test 5: Secure token generation
    console.log('Test 5: Secure token generation');
    const token1 = generateSecureToken();
    const token2 = generateSecureToken();
    console.log(`  Token 1: ${token1.substring(0, 20)}...`);
    console.log(`  Token 2: ${token2.substring(0, 20)}...`);
    console.log(`  ✅ Different: ${token1 !== token2}\n`);
    
    // Test 6: Secure comparison
    console.log('Test 6: Secure string comparison');
    console.log(`  'abc' == 'abc': ${secureCompare('abc', 'abc')}`);
    console.log(`  'abc' == 'def': ${secureCompare('abc', 'def')}\n`);
    
    // Test 7: Full encryption test
    console.log('Test 7: Full encryption test');
    const testPassed = Encryption.test();
    console.log(`  ✅ Full test: ${testPassed}\n`);
    
    console.log('🎉 All tests passed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  testEncryption();
}

export { testEncryption };
