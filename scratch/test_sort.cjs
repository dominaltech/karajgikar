const badshah = {
  name: "Badhsah Peth, 9879879878",
  id: "CUST-00125",
  createdAt: "2026-11-21T13:49:39.608Z",
  updatedAt: "2026-11-26T07:12:27.479Z",
  latestBill: null,
  latestPurchase: null
};

const aayann = {
  name: "AAYYAANN",
  id: "CUST-00164",
  createdAt: "2026-11-26T06:40:48.817Z",
  updatedAt: "2026-11-26T07:11:42.794Z",
  latestBill: {
    billNo: "87",
    amount: 150000,
    date: "2026-09-02"
  },
  latestPurchase: {
    id: "87",
    purchaseDate: "2026-09-02"
  }
};

const aadil = {
  name: "Aadil Bhai Mahagami",
  id: "CUST-00155",
  createdAt: "2026-11-26T06:38:16.623Z",
  updatedAt: "2026-11-26T06:38:16.623Z",
  latestBill: {
    billNo: "86",
    amount: 5500,
    date: "2026-09-02"
  },
  latestPurchase: {
    id: "86",
    purchaseDate: "2026-09-02"
  }
};

// Current sort in CustomerDirectory.jsx:
const sortBy = 'latest-date';
const comparator = (a, b) => {
  if (sortBy === 'latest-date' || sortBy === 'latest-bill') {
    const hasBillA = a.latestBill ? 1 : 0;
    const hasBillB = b.latestBill ? 1 : 0;
    // 1. Customers with bills ALWAYS on top
    if (hasBillB !== hasBillA) return hasBillB - hasBillA;

    // 2. Highest voucher number strictly on top (sequential newest transaction)
    const billA = parseInt(String(a.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
    const billB = parseInt(String(b.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
    if (billB !== billA) return billB - billA;

    // 3. Bill transaction date
    const dateA = a.latestBill?.date || a.latestPurchase?.purchaseDate || '';
    const dateB = b.latestBill?.date || b.latestPurchase?.purchaseDate || '';
    if (dateB && dateA && dateB !== dateA) return dateB.localeCompare(dateA);

    const idA = parseInt(String(a.id || '0').replace(/\D/g, ''), 10) || 0;
    const idB = parseInt(String(b.id || '0').replace(/\D/g, ''), 10) || 0;
    if (idB !== idA) return idB - idA;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  }
  return 0;
};

const list = [badshah, aayann, aadil];
list.sort(comparator);
console.log('Sorted order:', list.map(x => x.name));
