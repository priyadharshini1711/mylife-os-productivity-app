package com.smsmoney.tracker

/** Structured fields pulled out of a bank / card / UPI SMS. Empty string = not found. */
data class ParsedTxn(
    val type: String,          // "Debit", "Credit" or ""
    val amount: Double?,
    val mode: String,          // UPI, Card, IMPS, NEFT, ATM, ...
    val account: String,       // last digits of account / card
    val counterparty: String,  // merchant, payee, payer or VPA
    val reference: String,     // UPI ref / RRN / UTR / txn id
    val balance: Double?       // available balance / limit after txn
)

/**
 * Heuristic filter + parser for Indian transaction SMS.
 * Bank formats vary, so every field is best-effort; the raw message is always kept too.
 */
object TransactionParser {
    private val I = setOf(RegexOption.IGNORE_CASE)

    private val AMOUNT = Regex("""(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)""", I)
    // Fallback for formats without a currency marker, e.g. SBI "debited by 1200.0".
    private val AMOUNT_BARE = Regex("""\b(?:debited|credited|paid|spent|received)\s+(?:by|for|with|of)\s+([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b""", I)

    private val TXN_WORDS = Regex(
        """\b(debited|credited|spent|paid|received|withdrawn|sent|transferred|purchase|txn|transaction|refund(?:ed)?|deposited|debit|credit)\b""", I
    )

    // Messages that mention money but are NOT a completed transaction.
    private val EXCLUDE = Regex(
        """\b(otp|one[\s-]?time[\s-]?password|verification code|has requested|requested money|collect request|will be debited|is due|due date|due on|amount due|amt due|pre-?approved|apply now|get up\s?to)\b""", I
    )

    private val CARD_PHRASE = Regex("""\b(credit|debit)\s*card\b""", I)
    private val DEBIT = Regex("""\b(debited|spent|paid|withdrawn|sent|transferred|purchase|debit|dr)\b""", I)
    private val CREDIT = Regex("""\b(credited|received|deposited|refund(?:ed)?|credit|cr)\b""", I)

    private val ACCOUNT = Regex(
        """\b(?:a/c|acct|account|card|ac)\b\.?\s*(?:no\.?|number)?\s*(?:ending(?:\s*(?:with|in))?)?\s*[:\-]?\s*[xX*]*\s*(\d{3,6})\b""", I
    )

    private val VPA = Regex("""([a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,})""")

    private const val STOP = """(?=\s+(?:on|to|at|trf|via|ref\w*|upi|using|txn|avl|avbl|from|is|dated|thru|through|by|for|info|if|not)\b|\.(?:\s|$)|[,;:(]|\s*$)"""
    private val PAYEE = Regex("""\b(?:to|at|towards|on)\s+([A-Za-z][A-Za-z0-9 .&'_\-/]{1,40}?)$STOP""", I)
    private val PAYER = Regex("""\b(?:from|by)\s+([A-Za-z][A-Za-z0-9 .&'_\-/]{1,40}?)$STOP""", I)
    private val NOT_A_NAME = Regex("""^(your|you|a/c|ac|acct|account|card|rs|inr|bank|the|beneficiary|vpa|upi|ur|date|neft|imps|rtgs|nach|atm|mobile|net ?banking)\b""", I)

    private val REFERENCE = Regex(
        """\b(?:upi\s*ref(?:erence)?(?:\s*no)?|ref(?:erence)?(?:\s*no)?|rrn|utr|txn\s*(?:id|no)?|transaction\s*id|imps\s*ref)\b\.?\s*[:.#\-]?\s*(?:no\.?\s*)?([A-Za-z0-9]{6,})""", I
    )

    private val BALANCE = Regex(
        """\b(?:avl|avbl|available|avail|clear|cl)\.?\s*(?:balance|bal|lmt|limit)\b[^0-9]{0,20}?([0-9][0-9,]*(?:\.[0-9]{1,2})?)""", I
    )
    private val BAL_BEFORE = Regex("""(bal|balance|lmt|limit)[^0-9]{0,15}$""", I)

    /** True when the SMS looks like a real money movement from a bank/card/UPI sender. */
    fun isTransaction(sender: String, body: String): Boolean {
        // Banks use alphanumeric sender IDs (e.g. "AD-HDFCBK"); skip personal phone numbers.
        if (!sender.any { it.isLetter() }) return false
        if (findAmount(body) == null) return false
        if (!TXN_WORDS.containsMatchIn(body)) return false
        if (EXCLUDE.containsMatchIn(body)) return false
        return true
    }

    fun parse(body: String): ParsedTxn {
        val type = detectType(body)
        return ParsedTxn(
            type = type,
            amount = findAmount(body),
            mode = detectMode(body),
            account = ACCOUNT.find(body)?.groupValues?.get(1)?.takeLast(4) ?: "",
            counterparty = findCounterparty(body, type),
            reference = REFERENCE.findAll(body).map { it.groupValues[1] }
                .firstOrNull { r -> r.any { it.isDigit() } } ?: "",
            balance = BALANCE.find(body)?.groupValues?.get(1)?.let(::toNumber)
        )
    }

    /** First amount in the text that isn't a balance/limit figure. */
    private fun findAmount(body: String): Double? {
        for (m in AMOUNT.findAll(body)) {
            val before = body.substring(maxOf(0, m.range.first - 25), m.range.first)
            if (BAL_BEFORE.containsMatchIn(before)) continue
            toNumber(m.groupValues[1])?.let { return it }
        }
        return AMOUNT_BARE.find(body)?.groupValues?.get(1)?.let(::toNumber)
    }

    private fun detectType(body: String): String {
        val text = CARD_PHRASE.replace(body, "card") // "Credit Card" doesn't mean money came in
        val d = DEBIT.find(text)?.range?.first ?: Int.MAX_VALUE
        val c = CREDIT.find(text)?.range?.first ?: Int.MAX_VALUE
        return when {
            d == Int.MAX_VALUE && c == Int.MAX_VALUE -> ""
            d <= c -> "Debit"
            else -> "Credit"
        }
    }

    private fun detectMode(body: String): String {
        val t = body.lowercase()
        return when {
            Regex("""\bupi\b|\bvpa\b""").containsMatchIn(t) -> "UPI"
            Regex("""\bimps\b""").containsMatchIn(t) -> "IMPS"
            Regex("""\bneft\b""").containsMatchIn(t) -> "NEFT"
            Regex("""\brtgs\b""").containsMatchIn(t) -> "RTGS"
            Regex("""\batm\b|withdrawn""").containsMatchIn(t) -> "ATM"
            Regex("""credit\s*card""").containsMatchIn(t) -> "Credit Card"
            Regex("""debit\s*card""").containsMatchIn(t) -> "Debit Card"
            Regex("""\bcard\b""").containsMatchIn(t) -> "Card"
            Regex("""\bnach\b|\becs\b|autopay|auto-debit|mandate|\bsi\b""").containsMatchIn(t) -> "Auto-debit"
            Regex("""wallet""").containsMatchIn(t) -> "Wallet"
            else -> "Bank"
        }
    }

    private fun findCounterparty(body: String, type: String): String {
        VPA.find(body)?.let { return it.groupValues[1] }
        val order = if (type == "Credit") listOf(PAYER, PAYEE) else listOf(PAYEE, PAYER)
        for (rx in order) {
            for (m in rx.findAll(body)) {
                val name = m.groupValues[1].trim()
                if (name.length >= 2 && !NOT_A_NAME.containsMatchIn(name) && !name.all { it.isDigit() || it == ',' || it == '.' }) {
                    return name
                }
            }
        }
        return ""
    }

    private fun toNumber(s: String): Double? = s.replace(",", "").toDoubleOrNull()
}
