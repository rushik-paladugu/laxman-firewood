import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { PageIntro } from '../components/Layout';
import { CUSTOMER_WHATSAPP_ENQUIRY, DELIVERY_TIME_OPTIONS, QUANTITY_RANGES, WEIGHBRIDGE_NOTE } from '../lib/constants';
import { currentSource } from '../lib/native';
import { getOwnerPinStatus, getOwnerSession, placeOrder, requestDataDeletion, setOwnerPin, signInOwner, signOutOwner, trackOrder, verifyOwnerPin } from '../lib/repository';
import { navigate, routeHref } from '../lib/routing';
import type { BusinessSettings, PlaceOrderInput, Product, TrackedOrder } from '../lib/types';
import { createIdempotencyKey, formatCurrency, formatDate, formatDateTime, formatIndianMobile, telHref, todayIsoDate, whatsappHref } from '../lib/utils';
import { validatePlaceOrder, validateTracking } from '../lib/validation';

interface PublicProps {
  settings: BusinessSettings;
  products: Product[];
  mode: 'supabase' | 'demo';
}

export function HomePage({ settings, products, mode }: PublicProps) {
  const whatsapp = whatsappHref(settings.whatsappNumber, CUSTOMER_WHATSAPP_ENQUIRY);
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Laxman Firewood • Hyderabad</p>
            <h1>{settings.headline}</h1>
            <p className="lead">
              Dry neem, babool and mango wood for restaurants, bakeries, hostels, sweet shops
              and other commercial kitchens. Tell us the approximate quantity — final weight is
              confirmed on the weighbridge.
            </p>
            <div className="hero-actions">
              <a className="button button-primary button-large" href={routeHref('order')}>Order Wood</a>
              <a className="button button-whatsapp button-large" href={whatsapp} target="_blank" rel="noreferrer">
                <Icon name="chat" /> WhatsApp
              </a>
              <a className="button button-secondary button-large" href={telHref(settings.callNumbers[0] ?? '8919349920')}>
                <Icon name="phone" /> Call now
              </a>
            </div>
            <ul className="trust-list" aria-label="Service highlights">
              <li><Icon name="check" size={19} /> Prices negotiable</li>
              <li><Icon name="truck" size={19} /> Delivery across Hyderabad</li>
              <li><Icon name="shield" size={19} /> Weighbridge-confirmed weight</li>
            </ul>
            {mode === 'demo' && <p className="notice">Production database setup is pending; this preview uses demo data on this device.</p>}
          </div>
          <div className="hero-card" aria-label="Order summary">
            <div className="hero-card-icon"><Icon name="flame" size={42} /></div>
            <h2>Order in simple steps</h2>
            <ol>
              <li>Choose neem, babool or mango.</li>
              <li>Select approximate quantity in kg.</li>
              <li>Give delivery address, date and time.</li>
              <li>We confirm price and delivery with you.</li>
            </ol>
            <a className="button button-primary button-block" href={routeHref('order')}>Start order</a>
            <a className="text-link" href={routeHref('track')}>Already ordered? Track your order →</a>
          </div>
        </div>
      </section>

      <section id="wood-types" className="section anchor-section" tabIndex={-1} aria-labelledby="wood-types-title">
        <div className="container">
          <div className="section-heading">
            <p className="eyebrow">Wood types</p>
            <h2 id="wood-types-title">Choose your firewood</h2>
            <p>Only neem, babool and mango. Price is negotiable and confirmed before delivery.</p>
          </div>
          <div className="product-grid">
            {products.map((product) => (
              <article className="product-card" key={product.slug}>
                <div className="product-icon"><Icon name="wood" size={34} /></div>
                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <p className="price-line">
                  {product.pricePerKg === null ? 'Price negotiable' : `${formatCurrency(product.pricePerKg)} / kg`}
                </p>
                {product.priceNote && <p className="muted">{product.priceNote}</p>}
                <a className="button button-secondary button-block" href={routeHref('order')}>Order {product.name.replace(' wood', '')}</a>
              </article>
            ))}
          </div>
          <p className="notice">{WEIGHBRIDGE_NOTE}</p>
        </div>
      </section>

      <section id="how-it-works" className="section section-muted anchor-section" tabIndex={-1} aria-labelledby="how-title">
        <div className="container">
          <div className="section-heading">
            <p className="eyebrow">How it works</p>
            <h2 id="how-title">Simple ordering for busy kitchens</h2>
          </div>
          <div className="steps-grid">
            {[
              ['1', 'Send your requirement', 'Select wood type and approximate kg range. No exact-weight guessing.'],
              ['2', 'We confirm with you', 'We call or WhatsApp to confirm price, delivery date and time.'],
              ['3', 'Weighbridge and delivery', 'Final weight is confirmed on the weighbridge and wood is delivered to your address.'],
              ['4', 'Track and repeat', 'Use your order code and mobile number to track status any time.'],
            ].map(([number, title, text]) => (
              <article className="step-card" key={number}>
                <span>{number}</span><h3>{title}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="section anchor-section" tabIndex={-1} aria-labelledby="contact-title">
        <div className="container contact-panel">
          <div>
            <p className="eyebrow">Contact</p>
            <h2 id="contact-title">Need wood today?</h2>
            <p>Call or WhatsApp Laxman Firewood. Delivery is available across Hyderabad for commercial kitchens.</p>
          </div>
          <div className="contact-actions">
            {settings.callNumbers.map((number) => (
              <a key={number} className="button button-secondary" href={telHref(number)}>
                <Icon name="phone" /> {formatIndianMobile(number)}
              </a>
            ))}
            <a className="button button-whatsapp" href={whatsapp} target="_blank" rel="noreferrer">
              <Icon name="chat" /> WhatsApp {formatIndianMobile(settings.whatsappNumber)}
            </a>
            <a className="button button-primary" href={routeHref('order')}>Order online</a>
          </div>
        </div>
      </section>
    </>
  );
}

interface OrderDraft {
  shopName: string;
  mobile: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliveryTime: string;
  quantities: Record<string, string>;
  notes: string;
  preferredPayment: string;
  repeatOrder: string;
  idempotencyKey: string;
}

function initialDraft(): OrderDraft {
  try {
    const saved = localStorage.getItem('lf-order-draft-v1');
    if (saved) return { ...emptyDraft(), ...(JSON.parse(saved) as Partial<OrderDraft>) };
  } catch {
    // Ignore a damaged draft.
  }
  return emptyDraft();
}

function emptyDraft(): OrderDraft {
  return {
    shopName: '', mobile: '', deliveryAddress: '', deliveryDate: todayIsoDate(),
    deliveryTime: DELIVERY_TIME_OPTIONS[0], quantities: {}, notes: '',
    preferredPayment: 'Cash on delivery', repeatOrder: 'One-time order',
    idempotencyKey: createIdempotencyKey(),
  };
}

export function OrderPage({ settings, products, mode }: PublicProps) {
  const [draft, setDraft] = useState<OrderDraft>(initialDraft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{ orderCode: string; status: string } | null>(null);
  const whatsapp = whatsappHref(settings.whatsappNumber, CUSTOMER_WHATSAPP_ENQUIRY);

  useEffect(() => {
    localStorage.setItem('lf-order-draft-v1', JSON.stringify(draft));
  }, [draft]);

  const selectedSummary = useMemo(
    () => products.filter((product) => draft.quantities[product.slug])
      .map((product) => `${product.name}: approx. ${draft.quantities[product.slug]}`),
    [draft.quantities, products],
  );

  const update = <K extends keyof OrderDraft>(key: K, value: OrderDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '', form: '' }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input: PlaceOrderInput = {
      shopName: draft.shopName,
      mobile: draft.mobile,
      deliveryAddress: draft.deliveryAddress,
      deliveryDate: draft.deliveryDate,
      deliveryTime: draft.deliveryTime,
      items: products
        .filter((product) => draft.quantities[product.slug])
        .map((product) => ({ productSlug: product.slug, quantityRange: draft.quantities[product.slug] })),
      notes: draft.notes,
      preferredPayment: draft.preferredPayment,
      repeatOrder: draft.repeatOrder,
      source: currentSource(),
      idempotencyKey: draft.idempotencyKey,
    };
    const validation = validatePlaceOrder(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const result = await placeOrder(input);
      setConfirmation(result);
      localStorage.removeItem('lf-order-draft-v1');
      setDraft(emptyDraft());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Order could not be placed. Please call us.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmation) {
    return (
      <section className="container page-section narrow-page">
        <PageIntro eyebrow="Order received" title="Thank you. Your order is received." />
        <div className="success-card" role="status">
          <span className="success-icon"><Icon name="check" size={34} /></span>
          <p>Your order code is</p>
          <strong className="order-code">{confirmation.orderCode}</strong>
          <p>Please save this code. We will call or WhatsApp you to confirm price and delivery.</p>
          <p className="muted">{WEIGHBRIDGE_NOTE}</p>
          {mode === 'demo' && <p className="notice">Demo mode: this order is saved only on this device until Supabase is connected.</p>}
          <div className="button-row">
            <a className="button button-primary" href={routeHref('track')}>Track order</a>
            <a className="button button-whatsapp" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp us</a>
            <a className="button button-secondary" href={routeHref('home')}>Back to home</a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="container page-section">
      <PageIntro
        eyebrow="Order wood"
        title="Place your firewood order"
        description="Select approximate quantity only. Price is negotiable and we will confirm the final agreed amount with you."
      />
      <form className="form-card order-form" onSubmit={submit} noValidate>
        {errors.form && <div className="alert alert-error" role="alert">{errors.form}</div>}

        <fieldset>
          <legend>Choose wood and approximate quantity</legend>
          <p className="field-help">{WEIGHBRIDGE_NOTE}</p>
          <div className="quantity-grid">
            {products.map((product) => (
              <div className="field quantity-field" key={product.slug}>
                <label htmlFor={`quantity-${product.slug}`}>{product.name}</label>
                <select
                  id={`quantity-${product.slug}`}
                  value={draft.quantities[product.slug] ?? ''}
                  onChange={(event) => update('quantities', { ...draft.quantities, [product.slug]: event.target.value })}
                  aria-invalid={Boolean(errors.items)}
                  aria-describedby={errors.items ? 'items-error' : undefined}
                >
                  <option value="">Not needed</option>
                  {QUANTITY_RANGES.map((range) => (
                    <option key={range.label} value={range.label}>Approx. {range.label}</option>
                  ))}
                </select>
                <small>{product.pricePerKg === null ? 'Price negotiable' : `${formatCurrency(product.pricePerKg)} / kg • final amount confirmed by owner`}</small>
              </div>
            ))}
          </div>
          {errors.items && <p id="items-error" className="field-error" role="alert">{errors.items}</p>}
          {selectedSummary.length > 0 && (
            <div className="summary-box" aria-live="polite">
              <strong>Your approximate requirement</strong>
              <ul>{selectedSummary.map((item) => <li key={item}>{item}</li>)}</ul>
              <p>No exact total is calculated from the range. Owner will confirm the final agreed amount.</p>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>Your delivery address</legend>
          <div className="form-grid two-columns">
            <div className="field">
              <label htmlFor="shop-name">Shop / customer name *</label>
              <input id="shop-name" autoComplete="organization" value={draft.shopName}
                onChange={(event) => update('shopName', event.target.value)}
                aria-invalid={Boolean(errors.shopName)} aria-describedby={errors.shopName ? 'shop-error' : undefined} />
              {errors.shopName && <p id="shop-error" className="field-error">{errors.shopName}</p>}
            </div>
            <div className="field">
              <label htmlFor="mobile">Mobile number *</label>
              <input id="mobile" inputMode="tel" autoComplete="tel" placeholder="10-digit mobile"
                value={draft.mobile} onChange={(event) => update('mobile', event.target.value)}
                aria-invalid={Boolean(errors.mobile)} aria-describedby={errors.mobile ? 'mobile-error' : undefined} />
              {errors.mobile && <p id="mobile-error" className="field-error">{errors.mobile}</p>}
            </div>
            <div className="field span-two">
              <label htmlFor="delivery-address">Full delivery address *</label>
              <textarea id="delivery-address" rows={4} autoComplete="street-address"
                placeholder="Shop name, street, area, landmark, Hyderabad"
                value={draft.deliveryAddress} onChange={(event) => update('deliveryAddress', event.target.value)}
                aria-invalid={Boolean(errors.deliveryAddress)} aria-describedby={errors.deliveryAddress ? 'address-error' : undefined} />
              {errors.deliveryAddress && <p id="address-error" className="field-error">{errors.deliveryAddress}</p>}
            </div>
            <div className="field">
              <label htmlFor="delivery-date">Delivery date *</label>
              <input id="delivery-date" type="date" min={todayIsoDate()} value={draft.deliveryDate}
                onChange={(event) => update('deliveryDate', event.target.value)}
                aria-invalid={Boolean(errors.deliveryDate)} aria-describedby={errors.deliveryDate ? 'date-error' : undefined} />
              {errors.deliveryDate && <p id="date-error" className="field-error">{errors.deliveryDate}</p>}
            </div>
            <div className="field">
              <label htmlFor="delivery-time">Delivery time *</label>
              <select id="delivery-time" value={draft.deliveryTime} onChange={(event) => update('deliveryTime', event.target.value)}>
                {DELIVERY_TIME_OPTIONS.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="preferred-payment">Preferred payment</label>
              <select id="preferred-payment" value={draft.preferredPayment} onChange={(event) => update('preferredPayment', event.target.value)}>
                <option>Cash on delivery</option><option>UPI</option><option>Bank transfer</option>
                <option>Credit — please discuss</option><option>Call me to confirm</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="repeat-order">Repeat requirement</label>
              <select id="repeat-order" value={draft.repeatOrder} onChange={(event) => update('repeatOrder', event.target.value)}>
                <option>One-time order</option><option>Weekly</option><option>Every 15 days</option>
                <option>Monthly</option><option>As needed</option>
              </select>
            </div>
            <div className="field span-two">
              <label htmlFor="notes">Notes</label>
              <textarea id="notes" rows={3} placeholder="Gate timing, unloading help, landmark, or any special instruction"
                value={draft.notes} onChange={(event) => update('notes', event.target.value)} />
            </div>
          </div>
        </fieldset>

        <div className="form-submit-bar">
          <p>By placing this order, you agree we may call/WhatsApp you about price and delivery.</p>
          <button className="button button-primary button-large" type="submit" disabled={submitting}>
            {submitting ? 'Placing order…' : 'Place order'}
          </button>
        </div>
      </form>
    </section>
  );
}

const STATUS_LABELS: Record<TrackedOrder['status'], string> = {
  new: 'New — waiting for confirmation',
  accepted: 'Accepted',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function TrackPage({ settings }: { settings: BusinessSettings }) {
  const [orderCode, setOrderCode] = useState('');
  const [mobile, setMobile] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateTracking(orderCode, mobile);
    setErrors(validation);
    if (Object.keys(validation).length) return;
    setLoading(true);
    setResult(null);
    try {
      setResult(await trackOrder(orderCode, mobile));
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : 'Order not found.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="container page-section narrow-page">
      <PageIntro eyebrow="Track order" title="Track your firewood order" description="Enter your order code and the same mobile number used while ordering." />
      <form className="form-card" onSubmit={submit} noValidate>
        {errors.form && <div className="alert alert-error" role="alert">{errors.form}</div>}
        <div className="form-grid two-columns">
          <div className="field">
            <label htmlFor="track-code">Order code *</label>
            <input id="track-code" placeholder="FW-1001" autoCapitalize="characters" value={orderCode}
              onChange={(event) => setOrderCode(event.target.value.toUpperCase())}
              aria-invalid={Boolean(errors.orderCode)} />
            {errors.orderCode && <p className="field-error">{errors.orderCode}</p>}
          </div>
          <div className="field">
            <label htmlFor="track-mobile">Mobile number *</label>
            <input id="track-mobile" inputMode="tel" autoComplete="tel" value={mobile}
              onChange={(event) => setMobile(event.target.value)} aria-invalid={Boolean(errors.mobile)} />
            {errors.mobile && <p className="field-error">{errors.mobile}</p>}
          </div>
        </div>
        <button className="button button-primary button-large button-block" type="submit" disabled={loading}>
          {loading ? 'Checking…' : 'Track order'}
        </button>
      </form>

      {result && (
        <article className="tracking-card" aria-live="polite">
          <div className="tracking-header">
            <div><p className="eyebrow">{result.orderCode}</p><h2>{result.shopName}</h2></div>
            <span className={`status-pill status-${result.status}`}>{STATUS_LABELS[result.status]}</span>
          </div>
          <dl className="detail-list">
            <div><dt>Delivery</dt><dd>{formatDate(result.deliveryDate)} • {result.deliveryTime}</dd></div>
            <div><dt>Wood</dt><dd>{result.items.map((item) => `${item.productName}: approx. ${item.quantityRange}`).join(', ')}</dd></div>
            <div><dt>Final agreed amount</dt><dd>{formatCurrency(result.finalAmount)}</dd></div>
            <div><dt>Amount received</dt><dd>{formatCurrency(result.amountReceived)}</dd></div>
            <div><dt>Payment status</dt><dd>{result.paymentStatus.replace('_', ' ')}</dd></div>
            <div><dt>Actual weighbridge weight</dt><dd>{result.actualWeightKg ? `${result.actualWeightKg} kg` : 'Will be updated after weighing'}</dd></div>
            <div><dt>Last updated</dt><dd>{formatDateTime(result.updatedAt)}</dd></div>
          </dl>
          <div className="button-row">
            <a className="button button-whatsapp" href={whatsappHref(settings.whatsappNumber, `Hi Laxman Firewood, I want an update on order ${result.orderCode}.`)} target="_blank" rel="noreferrer">Ask on WhatsApp</a>
            <a className="button button-secondary" href={telHref(settings.callNumbers[0] ?? '8919349920')}>Call us</a>
          </div>
        </article>
      )}
    </section>
  );
}

function LegalShell({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <section className="container page-section narrow-page">
      <PageIntro eyebrow={eyebrow} title={title} />
      <article className="legal-card">{children}</article>
    </section>
  );
}

function placeholder(value: string, label: string): string {
  return value.trim() || `[${label} — to be added before launch]`;
}

export function PrivacyPage({ settings }: { settings: BusinessSettings }) {
  return (
    <LegalShell eyebrow="Privacy" title="Privacy Policy">
      <p><strong>Last updated:</strong> [Launch date]</p>
      <p>{placeholder(settings.legalName, 'Legal business name')} (“Laxman Firewood”, “we”) operates the Laxman Firewood website and mobile apps for firewood ordering and delivery in Hyderabad.</p>
      <h2>Information we collect</h2>
      <ul>
        <li>Shop/customer name, mobile number and delivery address when you place an order.</li>
        <li>Wood type, approximate quantity range, delivery date/time, notes, payment preference and repeat-order preference.</li>
        <li>Order status, final agreed amount, amount received, payment method/status and actual weighbridge weight.</li>
        <li>Owner account email and device push-notification token for the owner dashboard, if enabled.</li>
        <li>Basic technical/security logs needed to prevent abuse and operate the service.</li>
      </ul>
      <h2>How we use information</h2>
      <p>We use this information to confirm and deliver orders, contact you by phone or WhatsApp about your order, maintain customer/order records, process payments agreed with you, send owner new-order alerts, improve service, and meet legal obligations. We do not sell personal information.</p>
      <h2>Sharing</h2>
      <p>Information is shared only with service providers needed to run the system, such as hosting, database, authentication, notification and messaging providers, and where required by law. Provider details will be updated here before public launch.</p>
      <h2>Retention and security</h2>
      <p>Order and customer records are kept for business, tax and dispute purposes for a reasonable period. Access to the owner dashboard is restricted by account login and database permissions.</p>
      <h2>Your choices</h2>
      <p>You may request access, correction or deletion of your personal information through the <a href={routeHref('delete-account')}>data deletion request page</a> or by contacting us. Some records may need to be retained for legal, tax or fraud-prevention reasons.</p>
      <h2>Contact</h2>
      <p>{placeholder(settings.legalName, 'Legal business name')}<br />{placeholder(settings.businessAddress, 'Business address')}<br />
      Email: {placeholder(settings.supportEmail, 'Support email')}<br />Phone: {settings.callNumbers.map(formatIndianMobile).join(' / ')}</p>
    </LegalShell>
  );
}

export function TermsPage({ settings }: { settings: BusinessSettings }) {
  return (
    <LegalShell eyebrow="Terms" title="Terms of Service">
      <p><strong>Last updated:</strong> [Launch date]</p>
      <h2>Orders and confirmation</h2>
      <p>Submitting an order is a request for firewood delivery. Laxman Firewood confirms availability, price, delivery date and time by phone or WhatsApp. An order is final only after confirmation.</p>
      <h2>Approximate quantity and weighbridge</h2>
      <p>Quantity selected online is an approximate kg range. {WEIGHBRIDGE_NOTE} The final agreed amount may be confirmed after weighing and discussion with you.</p>
      <h2>Prices and payment</h2>
      <p>Prices are negotiable unless a confirmed price is agreed for a specific order. Payment method and due time are agreed with the owner. Please check wood and weight at delivery and inform us promptly about any issue.</p>
      <h2>Delivery</h2>
      <p>Delivery is offered across Hyderabad subject to availability, vehicle access, local restrictions and weather. Delivery times are estimates and may change; we will inform you of major delays.</p>
      <h2>Cancellation</h2>
      <p>Contact us as early as possible to change or cancel an order. Costs already incurred for loading/transport after dispatch may apply where agreed and permitted by law.</p>
      <h2>Contact</h2>
      <p>{placeholder(settings.legalName, 'Legal business name')} • {placeholder(settings.businessAddress, 'Business address')} • {placeholder(settings.supportEmail, 'Support email')} • {settings.callNumbers.map(formatIndianMobile).join(' / ')}</p>
    </LegalShell>
  );
}

export function SupportPage({ settings }: { settings: BusinessSettings }) {
  const whatsapp = whatsappHref(settings.whatsappNumber, CUSTOMER_WHATSAPP_ENQUIRY);
  return (
    <section className="container page-section narrow-page">
      <PageIntro eyebrow="Support" title="Support and contact" description="For orders, delivery updates, price discussion or app help, contact Laxman Firewood." />
      <div className="support-grid">
        {settings.callNumbers.map((number) => (
          <a key={number} className="support-card" href={telHref(number)}>
            <Icon name="phone" size={30} /><strong>Call {formatIndianMobile(number)}</strong><span>Tap to call</span>
          </a>
        ))}
        <a className="support-card" href={whatsapp} target="_blank" rel="noreferrer">
          <Icon name="chat" size={30} /><strong>WhatsApp {formatIndianMobile(settings.whatsappNumber)}</strong><span>Send an enquiry</span>
        </a>
        <a className="support-card" href={routeHref('track')}>
          <Icon name="track" size={30} /><strong>Track order</strong><span>Use order code + mobile</span>
        </a>
      </div>
      <div className="legal-card">
        <h2>Business details</h2>
        <p><strong>Legal name:</strong> {placeholder(settings.legalName, 'Legal business name')}</p>
        <p><strong>Address:</strong> {placeholder(settings.businessAddress, 'Business address')}</p>
        <p><strong>Email:</strong> {settings.supportEmail ? <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a> : '[Support email — to be added before launch]'}</p>
        <p><strong>Service area:</strong> Hyderabad</p>
      </div>
    </section>
  );
}

export function DeleteAccountPage({ settings }: { settings: BusinessSettings }) {
  const [form, setForm] = useState({ name: '', mobile: '', email: '', details: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || (!form.mobile.trim() && !form.email.trim())) {
      setStatus('error');
      setMessage('Enter your name and either mobile number or email.');
      return;
    }
    setStatus('sending');
    try {
      await requestDataDeletion(form);
      setStatus('sent');
      setMessage('Your request has been recorded. We may contact you to verify identity before deleting data.');
      setForm({ name: '', mobile: '', email: '', details: '' });
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Request could not be sent.');
    }
  };

  return (
    <section className="container page-section narrow-page">
      <PageIntro
        eyebrow="Privacy choices"
        title="Account and data deletion request"
        description="Customers do not need an account to order. Use this form to request deletion of customer/order personal data, or contact support directly."
      />
      <form className="form-card" onSubmit={submit}>
        {message && <div className={`alert ${status === 'error' ? 'alert-error' : 'alert-success'}`} role="status">{message}</div>}
        <div className="form-grid two-columns">
          <div className="field"><label htmlFor="delete-name">Your name *</label>
            <input id="delete-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div>
          <div className="field"><label htmlFor="delete-mobile">Mobile used for orders</label>
            <input id="delete-mobile" inputMode="tel" value={form.mobile} onChange={(event) => setForm({ ...form, mobile: event.target.value })} /></div>
          <div className="field span-two"><label htmlFor="delete-email">Email</label>
            <input id="delete-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></div>
          <div className="field span-two"><label htmlFor="delete-details">Details</label>
            <textarea id="delete-details" rows={4} value={form.details} onChange={(event) => setForm({ ...form, details: event.target.value })}
              placeholder="Order codes or information you want deleted" /></div>
        </div>
        <p className="muted">Some invoice/tax or dispute records may be retained where legally required. Owner dashboard accounts are deleted by the business administrator after identity verification.</p>
        <button className="button button-primary button-large" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? 'Sending…' : 'Submit deletion request'}
        </button>
        <p>Or call {settings.callNumbers.map(formatIndianMobile).join(' / ')}.</p>
      </form>
    </section>
  );
}

export function OwnerLoginPage({ mode }: { mode: 'supabase' | 'demo' }) {
  const [stage, setStage] = useState<'loading' | 'auth' | 'pin' | 'setup'>('loading');
  const [email, setEmail] = useState(mode === 'demo' ? 'owner@laxmanfirewood.in' : 'rushikpaladugu@gmail.com');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [sessionEmail, setSessionEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const moveToPinStage = async () => {
    const status = await getOwnerPinStatus();
    setStage(status.pinSet ? 'pin' : 'setup');
    if (status.lockedUntil) {
      setError(`PIN is temporarily locked until ${new Date(status.lockedUntil).toLocaleTimeString('en-IN')}.`);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await getOwnerSession();
        if (cancelled) return;
        if (!session) {
          setStage('auth');
          return;
        }
        setSessionEmail(session.email);
        await moveToPinStage();
      } catch (err) {
        if (!cancelled) {
          setStage('auth');
          setError(err instanceof Error ? err.message : 'Owner login could not load.');
        }
      }
    })();
    return () => { cancelled = true; };
    // Run once on fresh entry; PIN is required every time this page is entered.
  }, []);

  const submitAuth = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signInOwner(email, password);
      setSessionEmail(email);
      setPassword('');
      await moveToPinStage();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const submitPin = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await verifyOwnerPin(pin);
      setPin('');
      navigate('dashboard');
    } catch (err) {
      setPin('');
      setError(err instanceof Error ? err.message : 'Incorrect PIN');
    } finally {
      setLoading(false);
    }
  };

  const submitSetup = async (event: FormEvent) => {
    event.preventDefault();
    if (newPin !== confirmPin) {
      setError('New PIN and confirm PIN do not match.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await setOwnerPin(newPin);
      await verifyOwnerPin(newPin);
      setNewPin('');
      setConfirmPin('');
      navigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN could not be set.');
    } finally {
      setLoading(false);
    }
  };

  const useDifferentAccount = async () => {
    await signOutOwner();
    setSessionEmail('');
    setPin('');
    setStage('auth');
  };

  const pinField = (
    id: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    autoFocus = false,
  ) => (
    <div className="field pin-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={8}
        placeholder="••••"
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 8))}
        required
      />
    </div>
  );

  return (
    <section className="container page-section narrow-page">
      <PageIntro
        eyebrow="Owner only"
        title={stage === 'pin' ? 'Enter owner PIN' : stage === 'setup' ? 'Set owner PIN' : 'Owner login'}
        description="Customers do not need a PIN. The owner dashboard opens only after owner sign-in and correct PIN entry."
      />
      <div className="form-card login-card">
        {mode === 'demo' && (
          <div className="alert alert-warning">
            Demo mode: Supabase is not connected. Demo owner password is any 4+ characters and demo PIN is <strong>1234</strong>.
            Production PIN is verified on the server and never stored in the browser/app.
          </div>
        )}
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        {stage === 'loading' && <p role="status">Checking owner session…</p>}

        {stage === 'auth' && (
          <form className="login-form" onSubmit={submitAuth}>
            <div className="field">
              <label htmlFor="owner-email">Owner email</label>
              <input id="owner-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="owner-password">Password</label>
              <input id="owner-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </div>
            <button className="button button-primary button-large button-block" type="submit" disabled={loading}>
              {loading ? 'Checking…' : 'Continue to PIN'}
            </button>
          </form>
        )}

        {stage === 'pin' && (
          <form className="login-form" onSubmit={submitPin}>
            <p className="muted">Signed in as {sessionEmail}. Enter PIN to open the dashboard. Refresh, app restart or returning from the customer website will ask for PIN again.</p>
            {pinField('owner-pin', 'Owner PIN', pin, setPin, true)}
            <div className="pin-keypad" aria-label="PIN keypad">
              {['1','2','3','4','5','6','7','8','9','Clear','0','⌫'].map((key) => (
                <button
                  key={key}
                  type="button"
                  className="pin-key"
                  aria-label={key === '⌫' ? 'Delete last PIN digit' : key === 'Clear' ? 'Clear PIN' : `PIN digit ${key}`}
                  onClick={() => {
                    if (key === 'Clear') setPin('');
                    else if (key === '⌫') setPin(pin.slice(0, -1));
                    else setPin(`${pin}${key}`.slice(0, 8));
                  }}
                >
                  {key}
                </button>
              ))}
            </div>
            <button className="button button-primary button-large button-block" type="submit" disabled={loading || pin.length < 4}>
              {loading ? 'Checking PIN…' : 'Unlock dashboard'}
            </button>
            <button className="text-link centered" type="button" onClick={useDifferentAccount}>Use a different owner account</button>
          </form>
        )}

        {stage === 'setup' && (
          <form className="login-form" onSubmit={submitSetup}>
            <p className="muted">First-time setup for {sessionEmail}. Choose a 4 to 8 digit PIN. It will be stored only as a secure hash on the server.</p>
            {pinField('new-owner-pin', 'New PIN', newPin, setNewPin, true)}
            {pinField('confirm-owner-pin', 'Confirm PIN', confirmPin, setConfirmPin)}
            <button className="button button-primary button-large button-block" type="submit" disabled={loading || newPin.length < 4}>
              {loading ? 'Saving PIN…' : 'Set PIN and open dashboard'}
            </button>
            <button className="text-link centered" type="button" onClick={useDifferentAccount}>Use a different owner account</button>
          </form>
        )}

        <a className="text-link centered" href={routeHref('home')}>← Customer website</a>
      </div>
    </section>
  );
}
