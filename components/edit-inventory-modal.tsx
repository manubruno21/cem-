"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { supabase } from "@/lib/supabase/client"

interface InventoryItem {
  id: string
  name: string
  category: string
  price_per_day: number
  type: "bulto" | "serie"
  total_quantity: number
  created_at: string
}

interface EditInventoryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItem | null
}

export default function EditInventoryModal({ open, onOpenChange, item }: EditInventoryModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price_per_day: 0,
    type: "bulto" as "bulto" | "serie",
    total_quantity: 0,
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (item) {
      setFormData({
        name: item.name,
        category: item.category,
        price_per_day: item.price_per_day,
        type: item.type,
        total_quantity: item.total_quantity,
      })
    }
  }, [item])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!item) return

    setLoading(true)
    try {
      const { error } = await supabase
        .from("inventory")
        .update({
          name: formData.name,
          category: formData.category,
          price_per_day: formData.price_per_day,
          type: formData.type,
          total_quantity: formData.total_quantity,
        })
        .eq("id", item.id)

      if (error) throw error

      onOpenChange(false)
    } catch (error) {
      console.error("Error updating inventory item:", error)
      alert("Error al actualizar el artículo: " + (error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Editar Artículo</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre del Equipo</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Categoría</Label>
            <Input
              id="category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Tipo de Equipo</Label>
            <Select
              value={formData.type}
              onValueChange={(value: "bulto" | "serie") => setFormData({ ...formData, type: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bulto">Por Bulto</SelectItem>
                <SelectItem value="serie">Por Número de Serie</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="quantity">Cantidad Total</Label>
            <Input
              id="quantity"
              type="number"
              min="0"
              value={formData.total_quantity}
              onChange={(e) => setFormData({ ...formData, total_quantity: Number.parseInt(e.target.value) || 0 })}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Precio por Día</Label>
            <Input
              id="price"
              type="number"
              min="0"
              step="0.01"
              value={formData.price_per_day}
              onChange={(e) => setFormData({ ...formData, price_per_day: Number.parseFloat(e.target.value) || 0 })}
              required
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
              {loading ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
