
// ============================================================================
//  LEGACY CHECKOUT MODULE
//  This code is running in production and customers are paying through it.
//  TASK: Refactor it. Behavior (including outputs and side effects) must not change.
//  If you think something is a BUG, do NOT silently fix it. Flag it.
// ============================================================================

type Item = {
    sku: string;
    name: string;
    price: number;
    qty: number;
    category: string; // "electronics" | "books" | "other"
};

export class Customer {
    public name: string;
    public type: string; // "regular" | "gold" | "platinum" | "employee"
    public email: string;
    public street: string;
    public city: string;
    public country: string;
    public zip: string;
    public joinedYear: number;
    public orders: any[] = [];
    public points: number = 0;

    constructor(
        name: string,
        type: string,
        email: string,
        street: string,
        city: string,
        country: string,
        zip: string,
        joinedYear: number
    ) {
        this.name = name;
        this.type = type;
        this.email = email;
        this.street = street;
        this.city = city;
        this.country = country;
        this.zip = zip;
        this.joinedYear = joinedYear;
    }
}

// logging
interface Logger {
    messages: string[];
    add(message: string): void;
}

class OrderLogger implements Logger {
    messages: string[] = [];

    add(message: string): void {
        this.messages.push(message);
    }
}

// email
interface EmailSender {
    send(to: string, subject: string, body: string): void;
}

class ConsoleEmailSender implements EmailSender {
    send(to: string, subject: string, body: string): void {
        console.log("EMAIL to=" + to + " subject=" + subject + " body=" + body);
    }
}


function formatAddress(customer: Customer): string {
    return customer.street + ", " + customer.city + ", " + customer.zip + ", " + customer.country;
}

class SubtotalCalculator {
    calculate(items: Item[]): number {
        let subtotal = 0;
        for (const item of items) {
            subtotal = subtotal + item.price * item.qty;
        }
        return subtotal;
    }
}

// discount
interface DiscountType {
    readonly type: string;
    calculate(customer: Customer, total: number): number;
}

class RegularDiscount implements DiscountType {
    readonly type = "regular";

    calculate(customer: Customer, total: number): number {
        const MINIMUM_ORDER_TOTAL = 500;
        const DISCOUNT_RATE = 0.02;
        let d = 0;
        if (total > MINIMUM_ORDER_TOTAL) d = total * DISCOUNT_RATE;
        return d;
    }
}

class LoyaltyDiscount implements DiscountType {
    constructor(readonly type: string, private readonly rate: number) { }

    calculate(customer: Customer, total: number): number {
        const LOYALTY_YEARS = 5;
        const LOYALTY_BONUS_RATE = 0.02;

        let discount = total * this.rate;

        if (new Date().getFullYear() - customer.joinedYear > LOYALTY_YEARS) {
            discount = discount + total * LOYALTY_BONUS_RATE;
        }

        return discount;
    }
}

class EmployeeDiscount implements DiscountType {
    readonly type = "employee";

    calculate(customer: Customer, total: number): number {
        const DISCOUNT_RATE = 0.3;
        return total * DISCOUNT_RATE;
    }
}

class DiscountCalculator {
    constructor(
        private readonly discounts: DiscountType[] = [
            new RegularDiscount(),
            new LoyaltyDiscount("gold", 0.05),
            new LoyaltyDiscount("platinum", 0.1),
            new EmployeeDiscount(),
        ]
    ) { }

    calculate(customer: Customer, total: number): number {
        for (const discount of this.discounts) {
            if (discount.type == customer.type) {
                return discount.calculate(customer, total);
            }
        }
        return 0;
    }
}

// coupon
interface CouponType {
    readonly code: string;
    canApply(customer: Customer): boolean;
    apply(total: number): number;
}

class Welcome10Coupon implements CouponType {
    readonly code = "WELCOME10";

    canApply(customer: Customer): boolean {
        return customer.orders.length == 0;
    }

    apply(total: number): number {
        const DISCOUNT_RATE = 0.1;
        return total * DISCOUNT_RATE;
    }
}

class BlackFridayCoupon implements CouponType {
    readonly code = "BLACKFRIDAY";

    canApply(customer: Customer): boolean {
        const NOVEMBER = 10;
        return new Date().getMonth() == NOVEMBER;
    }

    apply(total: number): number {
        const DISCOUNT_AMOUNT = 50;
        return DISCOUNT_AMOUNT;
    }
}

class CouponCalculator {
    constructor(
        private readonly logger: Logger,
        private readonly coupons: CouponType[] = [new Welcome10Coupon(), new BlackFridayCoupon()]
    ) { }
    private isCouponCodeEmpty(couponCode: string): boolean {
        return couponCode == null || couponCode == "";
    }
    calculate(couponCode: string, customer: Customer, total: number): number {
        if (this.isCouponCodeEmpty(couponCode)) return 0;

        for (const coupon of this.coupons) {
            if (coupon.code == couponCode && coupon.canApply(customer)) {
                return coupon.apply(total);
            }
        }

        this.logger.add("Invalid coupon " + couponCode);
        return 0;
    }
}

// gift wrap
class GiftWrapCalculator {
    calculate(giftWrap: boolean): number {
        const GIFT_WRAP_FEE = 25;
        return giftWrap ? GIFT_WRAP_FEE : 0;
    }
}

// shipping
interface ShippingType {
    calculate(customer: Customer, express: boolean): number;
}

interface CountryShippingType extends ShippingType {
    supports(country: string): boolean;
}

class EgyptShipping implements CountryShippingType {
    private readonly discountedCities = ["Cairo", "Giza"];

    supports(country: string): boolean {
        return country == "EG";
    }

    calculate(customer: Customer, express: boolean): number {
        const EXPRESS_FEE = 80;
        const STANDARD_FEE = 40;
        const CITY_DISCOUNT = 10;
        const fee = express ? EXPRESS_FEE : STANDARD_FEE;
        return this.discountedCities.includes(customer.city) ? fee - CITY_DISCOUNT : fee;
    }
}

class SaudiAndUaeShipping implements CountryShippingType {
    private readonly countries = ["SA", "AE"];

    supports(country: string): boolean {
        return this.countries.includes(country);
    }

    calculate(customer: Customer, express: boolean): number {
        const EXPRESS_FEE = 250;
        const STANDARD_FEE = 150;
        return express ? EXPRESS_FEE : STANDARD_FEE;
    }
}

class InternationalShipping implements ShippingType {
    calculate(customer: Customer, express: boolean): number {
        const EXPRESS_FEE = 400;
        const STANDARD_FEE = 300;
        return express ? EXPRESS_FEE : STANDARD_FEE;
    }
}

class WeightCalculator {
    private readonly unitWeights = new Map([
        ["electronics", 2],
        ["books", 0.5],
    ]);

    calculate(items: Item[]): number {
        const DEFAULT_WEIGHT = 1;
        let weight = 0;
        for (const item of items) {
            weight += (this.unitWeights.get(item.category) ?? DEFAULT_WEIGHT) * item.qty;
        }
        return weight;
    }
}

class WeightFeeCalculator {
    constructor(private readonly weightCalculator = new WeightCalculator()) { }

    calculate(items: Item[]): number {
        const WEIGHT_LIMIT = 10;
        const FEE_PER_EXTRA_UNIT = 5;
        const weight = this.weightCalculator.calculate(items);
        return weight > WEIGHT_LIMIT ? (weight - WEIGHT_LIMIT) * FEE_PER_EXTRA_UNIT : 0;
    }
}

class FreeShippingPolicy {
    isEligible(customer: Customer, total: number): boolean {
        const MINIMUM_TOTAL = 1000;
        return total > MINIMUM_TOTAL && customer.type != "regular";
    }
}

class ShippingFeeCalculator {
    constructor(
        private readonly countryShippings: CountryShippingType[] = [new EgyptShipping(), new SaudiAndUaeShipping()],
        private readonly fallbackShipping: ShippingType = new InternationalShipping(),
        private readonly weightFee = new WeightFeeCalculator(),
        private readonly freeShipping = new FreeShippingPolicy()
    ) { }

    calculate(customer: Customer, items: Item[], express: boolean, total: number): number {
        if (this.freeShipping.isEligible(customer, total)) return 0;

        let shipping = this.fallbackShipping;
        for (const countryShipping of this.countryShippings) {
            if (countryShipping.supports(customer.country)) {
                shipping = countryShipping;
                break;
            }
        }

        const shippingFee = shipping.calculate(customer, express);
        const extraWeightFee = this.weightFee.calculate(items);
        return shippingFee + extraWeightFee;
    }
}

// tax
class TaxCalculator {
    private readonly taxPercents = new Map([
        ["EG", 14],
        ["SA", 15],
        ["AE", 5],
    ]);

    getPercent(country: string): number {
        const NO_TAX = 0;
        return this.taxPercents.get(country) ?? NO_TAX;
    }

    calculate(customer: Customer, total: number): number {
        return total * (this.getPercent(customer.country) / 100);
    }
}

// pricing
interface PriceCalculation {
    calculate(customer: Customer, items: Item[], couponCode: string, express: boolean, giftWrap: boolean): number;
}

class PriceCalculator implements PriceCalculation {
    constructor(
        logger: Logger,
        private readonly subtotalCalculator = new SubtotalCalculator(),
        private readonly discountCalculator = new DiscountCalculator(),
        private readonly couponCalculator = new CouponCalculator(logger),
        private readonly shippingFeeCalculator = new ShippingFeeCalculator(),
        private readonly giftWrapCalculator = new GiftWrapCalculator(),
        private readonly taxCalculator = new TaxCalculator()
    ) { }

    calculate(customer: Customer, items: Item[], couponCode: string, express: boolean, giftWrap: boolean): number {
        const subtotal = this.subtotalCalculator.calculate(items);

        const discount = this.discountCalculator.calculate(customer, subtotal);

        const couponDiscount = this.couponCalculator.calculate(couponCode, customer, subtotal);

        const discounted = subtotal - (discount + couponDiscount);

        const shipped = discounted + this.shippingFeeCalculator.calculate(customer, items, express, discounted);

        const taxed = shipped + this.taxCalculator.calculate(customer, shipped);

        const giftWrapFee = this.giftWrapCalculator.calculate(giftWrap);
        const total = taxed + giftWrapFee + this.taxCalculator.calculate(customer, giftWrapFee);

        return Math.round(total * 100) / 100;
    }
}

// order completion

class LoyaltyPointsService {
    award(customer: Customer, total: number): void {
        customer.points = customer.points + Math.floor(total / 10);
        if (customer.type == "employee") customer.points = 0;
    }
}

class OrderEmailConfirmation {
    constructor(private readonly emailSender: EmailSender) { }
    notify(customer: Customer, total: number): void {
        this.emailSender.send(
            customer.email,
            "Order confirmed",
            "Hi " + customer.name + ", your total is " + total + " EGP. Shipping to " + formatAddress(customer)
        );
    }
}

interface OrderCompletion {
    complete(customer: Customer, items: Item[], total: number): void;
}

class OrderCompleter implements OrderCompletion {
    constructor(
        private readonly notifier: OrderEmailConfirmation,
        private readonly logger: Logger,
        private readonly loyaltyPoints = new LoyaltyPointsService()
    ) { }

    complete(customer: Customer, items: Item[], total: number): void {
        customer.orders.push({ items: items, total: total, date: new Date() });
        this.loyaltyPoints.award(customer, total);
        this.notifier.notify(customer, total);
        this.logger.add("Order processed for " + customer.email + " total=" + total);
    }
}

// invoice
interface InvoiceFormat {
    format(customer: Customer, items: Item[], total: number): string;
}

class InvoiceFormatter implements InvoiceFormat {
    constructor(
        private readonly subtotalCalculator = new SubtotalCalculator(),
        private readonly taxCalculator = new TaxCalculator()
    ) { }

    format(customer: Customer, items: Item[], total: number): string {
        let out = "INVOICE\n";
        out += customer.name + "\n";
        out += formatAddress(customer) + "\n";
        out += "----------------\n";
        for (const item of items) {
            out += item.name + " x" + item.qty + " = " + item.price * item.qty + "\n";
        }
        out += "Subtotal: " + this.subtotalCalculator.calculate(items) + "\n";
        out += "VAT: " + this.taxCalculator.getPercent(customer.country) + "%\n";
        out += "TOTAL: " + total + " EGP\n";
        return out;
    }
}


export class OrderProcessor {
    constructor(
        private readonly logger: Logger = new OrderLogger(),
        private readonly emailSender: EmailSender = new ConsoleEmailSender(),
        private readonly priceCalculator: PriceCalculation = new PriceCalculator(logger),
        private readonly orderCompleter: OrderCompletion = new OrderCompleter(
            new OrderEmailConfirmation(emailSender),
            logger
        ),
        private readonly invoiceFormatter: InvoiceFormat = new InvoiceFormatter()
    ) { }

    get log(): string[] {
        return this.logger.messages;
    }

    set log(messages: string[]) {
        this.logger.messages = messages;
    }

    process(customer: Customer | null, items: Item[], couponCode: string, express: boolean, giftWrap: boolean, isTest: boolean): number {
        if (customer == null) {
            this.logger.add("No customer");
            return -2;
        }

        if (items.length == 0) {
            this.logger.add("No items");
            return -1;
        }

        const total = this.priceCalculator.calculate(customer, items, couponCode, express, giftWrap);

        if (!isTest) {
            this.orderCompleter.complete(customer, items, total);
        }

        return total;
    }

    printInvoice(customer: Customer, items: Item[], total: number): string {
        return this.invoiceFormatter.format(customer, items, total);
    }

    sendEmail(to: string, subject: string, body: string): void {
        this.emailSender.send(to, subject, body);
    }
}