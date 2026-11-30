import { CartItem } from "@/app/reducer/cartReducer";

export type Users = {
  _id?: string;
  name: string;
  email: string;
  password?: string;
  role: string;
  status?: string;
  customerInfos?: Customer;
  created_at?: string;
  updated_at?: string;
};

export type Category = {
  _id?: string;
  parent_id?: string;
  url_slug?: string;
  name?: string;
  description?: string;
  imageUrl?: string[];
  attributes?: string[];
  seo_title?: string;
  seo_desc?: string;
  keywords?: string;
  sort_order?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

export type Brand = {
  _id: string;
  name: string;
  logoUrl?: string;
  status?: "active" | "inactive";
};

interface VariantAttribute {
  _id: string;
  name: string;
  product_id: string;
  values: string[];
}

export type Carrier = {
  _id?: string;
  name: string;
  contact: string;
  email: string;
  regionsServed: { region: string; basePrice: number }[];
  averageDeliveryTime: string;
  costPerKm: number;
  status: "active" | "inactive";
  timestamps?: string;
};

export type Product = {
  _id?: string;
  name: string;
  sku?: string;
  slug?: string;
  categoryId: string;
  brand: string | { _id: string; name: string };
  hasVariants?: boolean;
  variantThemes?: string[];
  keyFeatures?: any[];
  specifications?: any[];
  quantity: number;
  lowStockThreshold?: number;
  listPrice: number;
  price: number;
  mainImage?: string;
  images?: string[];
  description?: string;
  shortDescription?: string;
  variants?: any[];
  carrier?: string;
  relatedProducts?: any[];
  tags?: string[];
  status?: "draft" | "active" | "inactive";
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
};

export type Smartphones = {
  ModelName: string;
  SerialNumber: string;
  OperatingSystem: string;
  RAmMemory: number;
  InternalStorage: number;
  ExpandableStorage: string;
  RearCamera: string;
  FrontCamera: string;
  BatteryCapacity: number;
  ChargingType: string;
  Sensors: string;
  ScreenSize: number;
  CellularTechnology: string;
  WirelessCarrier: string;
  ConnectivityTechnology: string;
  RefreshRate: number;
  Weight: number;
  Warranty: string;
  Resolution: string;
  processor: number;
  BuildMaterial: string;
  WaterDustResistance: string;
  BoxContents: string;
  OtherFeature: string;
  Details: string;
};

export type SmartphonesVariants = {
  VariantID: number;
  id_product: number;
  variantSku: string;
  VariantName: string;
  variantPrice: number;
  variantSize: number;
  variantWeight: number;
  variantColor: string;
  StorageCapacity: string;
  RAM: number;
  StockLevel: number;
  Barcode: string;
  Dimensions: string;
  Weight: number;
  BatteryCapacity: number;
  ScreenSize: number;
  CameraSpecifications: string;
  OperatingSystem: string;
  Connectivity: string;
  Warranty: number;
  ReleaseDate: string;
  Discounts: string;
  VariantImageUrl: string;
  Features: string;
  ShippingWeight: number;
  Supplier: string;
  Popularity: string;
};

export type Shipping = {
  ShippingCost: number;
  orderId: number;
  customerId: number;
  ShippingAddress: string;
  ShippingMethod: string;
  Carrier: string;
  TrackingNumber: number;
  ShipmentDate: string;
  ExpectedDeliveryDate: string;
  ActualDeliveryDate: string;
  Weight: number;
  Dimensions: string;
  ShippingInstructions: string;
  InsuranceAmount: number;
  SignatureRequired: string;
  ReturnTrackingNumber: string;
  CustomsInformation: string;
  PackageContents: string;
  DeliveryConfirmation: string;
  ReturnStatus: string;
  PackagingType: string;
};

export type Inventory = {
  id_product: number;
  sku: string;
  stockQuantity: number;
  stockAvailability: number;
  product_name: string;
  minimumStockLevel: number;
  reorderQuantity: number;
  supplierId: number | string;
  warehouseLocation: string;
  batchNumber: number;
  expiryDate: string;
  dateReceived: string;
  dateLastSold: string;
  costPrice: number;
  sellingPrice: number;
  stockStatus: number;
  reservedStock: number;
  damagedStock: number;
  stockValue: number;
  stockTurnOverRate: number;
  lastCheckDate: string;
};

export type Orders = {
  _id?: string;
  orderNumber: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  products: CartItem[];
  subtotal: number;
  tax: number;
  shippingCost: number;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  transactionId: string;
  customerDetails: {
    billingAddress: {
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      address?: string;
      city?: string;
      country?: string;
      postalCode?: string;
      preferences?: string[];
    };
  };
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  shippingStatus: Date;
  shippingDate: Date;
  deliveryDate: string;
  orderStatus: string;
  notes: string;
  couponCode: string;
  discount: number;
  createdAt: string;
};

export type ProductsFiles = {
  files_id: number;
  productId: number;
  filesUrl: string;
  originalname: string;
  mimetype: string;
  size: string;
};

// A single trust badge shown in the hero section
// (e.g. Secure Payment, Fast Shipping, 24/7 Support)
export type TrustBadge = {
  badgeId?: string;
  icon: string; // Icon identifier (maps to lucide-react / heroicons)
  title: string;
  description?: string;
  popupText?: string; // Text shown in a popup when clicked
  link?: string; // Link opened on click (or shown inside the popup)
};

export type HeroSection = {
  _id?: string;
  badgeId?: string | null;
  title: string;
  description?: string;
  imageUrl?: string;
  cta_text?: string;
  cta_link: string;
  imagePosition?: "behind" | "above";
  trustBadges?: TrustBadge[];
  created_at?: string;
};

export type Customer = {
  _id: string;
  userId: string;
  photo: string;
  language: string;
  billingAddress: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    street?: string;
    address?: string;
    city?: string;
    region?: string;
    country?: string;
    preferences?: string[];
  };
  shippingAddress: {
    street: string;
    region: string;
    city: string;
    address: string;
    country: string;
    carrier: string;
    shippingMethod: string;
  };
  billingMethod?: {
    methodType: string;
    details?: {
      token?: string;
      last4?: string;
      expiryDate?: string;
      cardholderName?: string;
    };
  };
  createdAt: Date;
  updatedAt: Date;
};

export type MonetbilPaymentRequest = {
  serviceKey: string;
  orderNumber: string;
  amount: number;
  phone?: string;
  phone_lock?: boolean;
  locale?: string;
  operator?: string;
  country?: string;
  currency?: string;
  itemRef?: string;
  paymentRef?: string;
  user?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  returnUrl?: string;
  notifyUrl?: string;
  logo?: string;
};

export interface Tag {
  _id: string;
  name: string;
  slug: string;
  description: string;
  status: "active" | "inactive";
}

export type Offer = {
  _id?: string;
  name: string;
  description?: string;
  type: "percentage" | "fixed" | "bogo" | "free_shipping" | "bundle";
  discountValue?: number;
  conditions?: {
    minPurchaseAmount?: number;
    eligibleProducts?: string[];
    startDate: string;
    endDate: string;
  };
  isActive: boolean;
};