// BolMechanic - Billing Engine
// Processes billing commands and generates job cards with WhatsApp/UPI links

export function createJobCard(billingIntent, existingCard = null) {
  const card = existingCard
    ? {
        ...existingCard,
        items: existingCard.items.map((i) => ({ ...i })),
      }
    : {
        id: 'JC-' + Date.now().toString(36).toUpperCase(),
        customer: '',
        vehicle: '',
        items: [],
        total: 0,
        timestamp: new Date().toISOString(),
        status: 'draft',
      };

  if (billingIntent.customer) {
    card.customer = billingIntent.customer;
  }

  if (billingIntent.vehicle) {
    card.vehicle = `${billingIntent.vehicle.brand || ''} ${billingIntent.vehicle.name}`.trim();
  }

  if (billingIntent.items && billingIntent.items.length > 0) {
    for (const item of billingIntent.items) {
      const existing = card.items.find(
        (i) => i.name.toLowerCase() === item.name.toLowerCase()
      );
      if (existing) {
        existing.price = item.price;
      } else {
        card.items.push({ ...item });
      }
    }
  }

  card.total = card.items.reduce((sum, item) => sum + (item.price || 0), 0);

  return card;
}

export function generateWhatsAppLink(jobCard) {
  const message = encodeURIComponent(
    `🔧 *BolMechanic — Job Card*\n\n` +
      `📋 Job Card: ${jobCard.id}\n` +
      `👤 Customer: ${jobCard.customer || 'Customer'} ji\n` +
      `🚗 Vehicle: ${jobCard.vehicle || 'Vehicle'}\n` +
      `📅 Date: ${new Date(jobCard.timestamp).toLocaleDateString('en-IN')}\n\n` +
      `*Items:*\n` +
      jobCard.items.map((item, i) => `${i + 1}. ${item.name}: ₹${item.price}`).join('\n') +
      `\n\n💰 *Total: ₹${jobCard.total}*\n\n` +
      `Pay via UPI: upi://pay?pa=bolmechanic@upi&am=${jobCard.total}&cu=INR\n` +
      `Thank you for choosing our garage! 🙏`
  );

  return `https://wa.me/?text=${message}`;
}

export function generateUPILink(jobCard, merchantUPI = 'bolmechanic@upi') {
  return `upi://pay?pa=${encodeURIComponent(merchantUPI)}&pn=BolMechanic+Garage&am=${jobCard.total}&tn=JobCard+${jobCard.id}&cu=INR`;
}

export function getJobCardSummaryText(jobCard, lang = 'hi') {
  if (!jobCard || jobCard.items.length === 0) {
    return lang === 'en'
      ? 'No bill items added yet. Speak the parts and labour charges to build the job card.'
      : 'Abhi koi bill items nahi hain. Kya repair hua hai woh bolo.';
  }

  const itemNames = jobCard.items.map((i) => i.name).join(', ');

  if (lang === 'en') {
    const customerLabel = jobCard.customer ? `for ${jobCard.customer}` : '';
    return `Job card ${customerLabel} is ready for ${jobCard.total} rupees. Items: ${itemNames}. Should I send it on WhatsApp?`.replace(/\s+/g, ' ');
  }

  const customerName = jobCard.customer ? `${jobCard.customer} ji` : 'Customer';
  return `${customerName} ka ${jobCard.total} rupaye ka job card taiyyar hai. Items hain: ${itemNames}. WhatsApp pe bhej doon?`;
}
