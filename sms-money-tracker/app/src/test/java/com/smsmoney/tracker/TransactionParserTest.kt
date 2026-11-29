package com.smsmoney.tracker

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TransactionParserTest {

    @Test fun hdfcUpiDebit() {
        val sms = "Sent Rs.250.00 From HDFC Bank A/C *1234 To SWIGGY On 28/11/26 Ref 433212345678 Not You? Call 18002586161"
        assertTrue(TransactionParser.isTransaction("AD-HDFCBK", sms))
        val p = TransactionParser.parse(sms)
        assertEquals("Debit", p.type)
        assertEquals(250.0, p.amount!!, 0.001)
        assertEquals("1234", p.account)
        assertEquals("SWIGGY", p.counterparty)
        assertEquals("433212345678", p.reference)
    }

    @Test fun sbiDebitWithoutCurrencySymbol() {
        val sms = "Dear UPI user A/C X5678 debited by 1200.0 on date 27Nov26 trf to RAHUL KUMAR Refno 433198765432. If not u? call 1800111109. -SBI"
        assertTrue(TransactionParser.isTransaction("VM-SBIUPI", sms))
        val p = TransactionParser.parse(sms)
        assertEquals("Debit", p.type)
        assertEquals(1200.0, p.amount!!, 0.001)
        assertEquals("UPI", p.mode)
        assertEquals("RAHUL KUMAR", p.counterparty)
    }

    @Test fun creditCardSpendIsDebitAndSkipsLimit() {
        val sms = "INR 3,499.00 spent using ICICI Bank Card XX9012 on 25-Nov-26 on AMAZON.IN. Avl Limit: INR 1,20,000.50. If not you, call 1800 2662."
        val p = TransactionParser.parse(sms)
        assertEquals("Debit", p.type)
        assertEquals(3499.0, p.amount!!, 0.001)
        assertEquals("9012", p.account)
        assertEquals("AMAZON.IN", p.counterparty)
        assertEquals(120000.5, p.balance!!, 0.001)
    }

    @Test fun neftCredit() {
        val sms = "Rs 15000.00 credited to your a/c XX3456 by NEFT from ACME PVT LTD on 01-11-26. Avl bal Rs 45,210.75"
        val p = TransactionParser.parse(sms)
        assertEquals("Credit", p.type)
        assertEquals("NEFT", p.mode)
        assertEquals("ACME PVT LTD", p.counterparty)
        assertEquals(45210.75, p.balance!!, 0.001)
    }

    @Test fun ignoresNonTransactions() {
        assertFalse(TransactionParser.isTransaction("AD-HDFCBK", "OTP for txn of Rs 999 at FLIPKART is 482910. Do not share."))
        assertFalse(TransactionParser.isTransaction("AD-ICICIB", "Your credit card bill of Rs 12,345 is due on 05-Dec-26. Pay now."))
        assertFalse(TransactionParser.isTransaction("AD-GPAY", "Rahul has requested Rs 300 via UPI. Approve in app."))
        assertFalse(TransactionParser.isTransaction("+919876543210", "I paid Rs 500 to you yesterday"))
    }
}
