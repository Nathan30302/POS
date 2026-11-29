import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { usableImageUrl } from '@/lib/productPhoto'
import type { Product, ProductInput } from '@/types/database'

type ApiProduct = {
  id: string
  name: string
  barcode: string | null
  sku: string | null
  category?: { name: string } | null
  costPrice: number
  sellingPrice: number
  stockQuantity: number
  lowStockThreshold: number
  trackExpiry?: boolean
  expiryDate?: string | null
  requiresPrescription?: boolean
  imageUrl?: string | null
  preferredSupplierId?: string | null
  preferredSupplier?: { id: string; name: string } | null
  _count?: { batches?: number }
  createdAt: string
  updatedAt: string
}

function mapProduct(p: ApiProduct): Product {
  return {
    id: p.id,
    name: p.name,
    barcode: p.barcode,
    sku: p.sku,
    category: p.category?.name || 'General',
    cost_price: p.costPrice,
    selling_price: p.sellingPrice,
    stock_quantity: p.stockQuantity,
    low_stock_threshold: p.lowStockThreshold,
    image_url: usableImageUrl(p.imageUrl) || null,
    preferred_supplier_id: p.preferredSupplierId || p.preferredSupplier?.id || null,
    preferred_supplier_name: p.preferredSupplier?.name || null,
    track_expiry: Boolean(p.trackExpiry),
    expiry_date: p.expiryDate || null,
    requires_prescription: Boolean(p.requiresPrescription),
    open_batches: p._count?.batches || 0,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }
}

type UseProductsOpts = {
  lean?: boolean
  /** Inventory: server-side pages (default 50). */
  pageSize?: number
  paginate?: boolean
}

export function useProducts(opts?: UseProductsOpts) {
  const lean = Boolean(opts?.lean)
  const paginate = Boolean(opts?.paginate) && !lean
  const pageSize = opts?.pageSize ?? 50
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const refresh = useCallback(
    async (refreshOpts?: {
      silent?: boolean
      q?: string
      page?: number
    }) => {
      if (!refreshOpts?.silent) setLoading(true)
      setError('')
      const q = refreshOpts?.q ?? query
      const nextPage = refreshOpts?.page ?? page
      try {
        const params = new URLSearchParams()
        if (lean) {
          params.set('lean', '1')
          params.set('noImages', '1')
        }
        if (paginate) {
          params.set('paginate', '1')
          params.set('page', String(nextPage))
          params.set('pageSize', String(pageSize))
        }
        if (q.trim()) params.set('q', q.trim())
        const qs = params.toString()
        const path = qs ? `/products?${qs}` : '/products'
        const data = await api<{
          products: ApiProduct[]
          total?: number
          page?: number
          totalPages?: number
        }>(path)
        setProducts(data.products.map(mapProduct))
        setTotal(data.total ?? data.products.length)
        setTotalPages(data.totalPages ?? 1)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load products')
      } finally {
        if (!refreshOpts?.silent) setLoading(false)
      }
    },
    [lean, page, pageSize, paginate, query],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function createProduct(input: ProductInput) {
    const data = await api<{ product: ApiProduct }>('/products', {
      method: 'POST',
      body: JSON.stringify({
        name: input.name,
        barcode: input.barcode || undefined,
        sku: input.sku || undefined,
        category: input.category,
        costPrice: input.cost_price,
        sellingPrice: input.selling_price,
        stockQuantity: input.stock_quantity,
        lowStockThreshold: input.low_stock_threshold,
        imageUrl: input.image_url || undefined,
        preferredSupplierId: input.preferred_supplier_id || null,
        trackExpiry: input.track_expiry ?? false,
        requiresPrescription: input.requires_prescription ?? false,
      }),
    })
    await refresh()
    return mapProduct(data.product)
  }

  async function updateProduct(productId: string, input: ProductInput) {
    const data = await api<{ product: ApiProduct }>(`/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: input.name,
        barcode: input.barcode || null,
        sku: input.sku || null,
        category: input.category,
        costPrice: input.cost_price,
        sellingPrice: input.selling_price,
        stockQuantity: input.stock_quantity,
        lowStockThreshold: input.low_stock_threshold,
        imageUrl: input.image_url || null,
        preferredSupplierId: input.preferred_supplier_id || null,
        trackExpiry: input.track_expiry ?? false,
        requiresPrescription: input.requires_prescription ?? false,
      }),
    })
    await refresh()
    return mapProduct(data.product)
  }

  async function deleteProduct(productId: string) {
    await api(`/products/${productId}`, { method: 'DELETE' })
    await refresh()
  }

  const applyStockDeltas = useCallback(
    (deltas: Array<{ productId: string; delta: number }>) => {
      if (!deltas.length) return
      const map = new Map(deltas.map((d) => [d.productId, d.delta]))
      setProducts((prev) =>
        prev.map((p) => {
          const delta = map.get(p.id)
          if (delta == null) return p
          return {
            ...p,
            stock_quantity: Math.max(0, p.stock_quantity + delta),
          }
        }),
      )
    },
    [],
  )

  const search = useCallback((q: string) => {
    setQuery(q)
    setPage(1)
  }, [])

  const goToPage = useCallback((next: number) => {
    setPage(Math.max(1, next))
  }, [])

  return {
    products,
    loading,
    error,
    refresh,
    applyStockDeltas,
    createProduct,
    updateProduct,
    deleteProduct,
    query,
    search,
    page,
    pageSize,
    total,
    totalPages,
    goToPage,
    paginate,
  }
}
