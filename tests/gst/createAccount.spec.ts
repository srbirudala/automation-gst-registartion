// tests/gst/createAccount.spec.ts
import { test, expect } from '@playwright/test';
import * as XLSX from 'xlsx';
import * as path from 'path';
import * as fs from 'fs';

// -------------------------------------------------
// 1. Static test – forces Playwright to discover file
// -------------------------------------------------
test('GST test file is discoverable', () => { });

// -------------------------------------------------
// 2. CONFIG
// -------------------------------------------------
const EXCEL_FILE_PATH = path.resolve(__dirname, '../data/GST_Data.xlsx'); // tests/gst/ → tests/data/
const SHEET_NAME = 'PromoterDetails';

interface PromoterData {
  State: string;
  ApplicationType: string;
  District: string;
  'Business Name': string;
  TAN: string;
  Email: string;
  Mobile: string; // Changed from number to string
  TaxPayer?: string;
}

// -------------------------------------------------
// 3. Safe Excel Reader
// -------------------------------------------------
function readExcelData(): PromoterData[] {
  if (!fs.existsSync(EXCEL_FILE_PATH)) {
    console.error(`Excel not found: ${EXCEL_FILE_PATH}`);
    return [];
  }

  try {
    const workbook = XLSX.readFile(EXCEL_FILE_PATH);
    const sheet = workbook.Sheets[SHEET_NAME];
    if (!sheet) {
      console.error(`Sheet "${SHEET_NAME}" not found`);
      return [];
    }

    const rows: PromoterData[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    return rows.filter(r => r.TAN && r.Mobile && r.Email);
  } catch (err) {
    console.error('Failed to read Excel:', err);
    return [];
  }
}

// -------------------------------------------------
// 4. Data-Driven Tests
// -------------------------------------------------
test.describe('GST Registration – Promoter Details', () => {
  const testData = readExcelData();

  if (testData.length === 0) {
    test('No valid test data – check Excel', () => { });
    return;
  }

  for (const d of testData) {
    test(`Fill GST Form – ${d['Business Name']}`, async ({ page }) => {
      console.log(`Running: ${d['Business Name']} | TAN: ${d.TAN}`);

      // 1. Open GST Portal
      await page.goto('https://reg.gst.gov.in/registration/', { waitUntil: 'networkidle' });

      // 2. Click "New Registration"
      const newRegBtn = page.getByRole('link', { name: /new registration/i });
      if (await newRegBtn.isVisible()) {
        await newRegBtn.click();
        await page.waitForURL(/apply/, { timeout: 10_000 });
      }

      const options = await page.$$eval('select#applnType option', opts =>
        opts.map(o => ({ text: o.textContent?.trim(), value: o.getAttribute('value') }))
      );
      console.log('Available Application Types:', options);

      // 3. Fill Dropdowns: Application Type, State, District
      // -------------------------------------------------
      // 3. Fill Dropdowns: Application Type, State, District
      // -------------------------------------------------
      const APPLICATION_TYPE_MAP: Record<string, string> = {
        Taxpayer: 'APLRG',
        'Tax Deductor': 'APLTD',
        'Tax Collector (e - Commerce)': 'APLTC',
        'GST Practitioner': 'RTTR1',
        'Non Resident Taxable Person': 'APLNR',
        'United Nation Body': 'APLUN',
        'Consulate or Embassy of Foreign Country': 'APLEM',
        'Other Notified Person': 'APLOT',
        'Non-Resident Online Services Provider and/or Non-Resident Online Money Gaming Supplier': 'REGOI',
      };

      // Application Type
      const appTypeValue = APPLICATION_TYPE_MAP[d.ApplicationType];
      if (!appTypeValue) throw new Error(`Invalid ApplicationType: ${d.ApplicationType}`);
      // --- Application Type = Tax Deductor ---
      await page.waitForSelector('select#applnType option', { state: 'attached', timeout: 15000 });
      await page.locator('select#applnType').selectOption('APLTD');
      console.log('Application Type: Tax Deductor');

      // --- State = Uttar Pradesh (UP) ---
      await page.waitForSelector('select#applnState option', { state: 'attached', timeout: 15000 });
      await page.locator('select#applnState').selectOption('09');
      console.log('State: Uttar Pradesh (09)');

      await page.waitForTimeout(1000); // Wait for Districts to load
      await page.fill('#bnm', d['Business Name']);
      console.log(`Business Name: ${d['Business Name']}`);

      // --- TAN Radio (wait for group to appear) ---
      await page.getByLabel('Tax Deduction Account Number (TAN)').click();

      // 6. Fill TAN Number (from Excel)

      await page.fill('#pan_card', d.TAN);
      console.log(`TAN: ${d.TAN}`);
      await page.fill('#email', d.Email);
      console.log(`Email: ${d.Email}`);
            console.log(`Mobile: ${d.Mobile}`);
      await page.fill('#mobile', String(d.Mobile));
      console.log(`Mobile: ${d.Mobile}`);


      // -------------------------------------------------
      // 6. WAIT FOR CAPTCHA – Manual Solve
      // -------------------------------------------------

// -------------------------------------------------
// 6. WAIT FOR CAPTCHA – Manual Solve (Cross-Platform)
// -------------------------------------------------
console.log('\nCAPTCHA appeared – solve it in the browser, then press RESUME in Playwright Inspector...\n');
await page.waitForSelector('#captcha', { timeout: 120_000 });

// Opens Playwright Inspector – you click "Resume" after solving
await page.pause();

console.log('CAPTCHA solved – clicking PROCEED...\n');

      // -------------------------------------------------
      // 7. Click PROCEED
      // -------------------------------------------------

      console.log('Waiting for GST Verification Page...');

      // Wait for URL
      await page.waitForURL('https://reg.gst.gov.in/registration/verify', { timeout: 60000 });

      // Wait for network to be idle (all requests done)
      await page.waitForLoadState('networkidle');

      await page.pause();

      // -------------------------------------------------
// 9. AFTER FIRST OTP – CAPTURE TRN & CONTINUE
// -------------------------------------------------

// 1. Wait for TRN screen (after first OTP)
await page.waitForURL('https://reg.gst.gov.in/registration/verify', { timeout: 6000 });
await page.waitForLoadState('networkidle');

// 2. Capture TRN from XPath
const trnXPath = '/html/body/div[2]/div[2]/div/div[2]/div/div[2]/div/div[1]/div/p/span[2]';
const trnText = await page.locator(`xpath=${trnXPath}`).innerText();
console.log(`Captured TRN: ${trnText}`);

// Optional: Save to file
await fs.promises.writeFile('TRN.txt', trnText);

// 3. Click PROCEED
await page.pause();

// 4. Enter TRN in #trnno
await page.waitForSelector('#trnno', { state: 'visible', timeout: 15000 });
await page.fill('#trnno', trnText);
console.log(`Filled TRN: ${trnText}`);

// 5. Solve SECOND CAPTCHA (manual)
console.log('\nSECOND CAPTCHA – solve in browser, then press ENTER in terminal...\n');
await page.waitForSelector('#captchatrn', { timeout: 10000 });

await page.pause();

// 7. Wait for second OTP screen

console.log('Second OTP screen – enter OTP manually from email/phone, then press ENTER in terminal...');

await page.pause();

// 8. Final PROCEED

console.log('GST Registration flow completed!');
await page.screenshot({ path: `screenshots/${d['Business Name']}_final.png` });



    });
  }
});