"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { X } from "lucide-react"
import { supabase } from "@/lib/supabase/client"

interface AddInventoryModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function AddInventoryModal({ open, onOpenChange }: AddInventoryModalProps) {
  const [loading, setLoading] = useState(false)
  const [itemType, setItemType] = useState("bulto")
  const [serials, setSerials] = useState<string[]>([])
  const [serialInput, setSerialInput] = useState("")

  const addSerial = () => {
    if (serialInput.trim() && !serials.includes(serialInput.trim())) {
      setSerials([...serials, serialInput.trim()])
      setSerialInput("")
    }
  }

  const removeSerial = (index: number) => {
    setSerials(serials.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const inventoryData = {
      name: formData.get("name") as string,
      category: formData.get("category") as string,
      price_per_day: Number.parseFloat(formData.get("price_per_day") as string),
      type: itemType,
      total_quantity:
        itemType === "bulto" ? Number.parseInt(formData.get("total_quantity") as string, 10) : serials.length,
    }

    try {
      const { data, error } = await supabase.from("inventory").insert([inventoryData]).select().single()
      if (error) throw error

      // If serialized item, add serial numbers
      if (itemType === "serie" && serials.length > 0) {
        const serialData = serials.map((serial) => ({
          inventory_id: data.id,
          serial_number: serial,
          status: "available",
        }))
        const { error: serialError } = await supabase.from("inventory_units").insert(serialData)
        if (serialError) throw serialError
      }

      onOpenChange(false)
      ;(e.target as HTMLFormElement).reset()
      setSerials([])
      setItemType("bulto")
    } catch (error) {
      console.error("Error creating inventory item:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Añadir Equipo al Inventario</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nombre del Equipo</Label>
            <Input id="name" name="name" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Categoría</Label>
            <Input id="category" name="category" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="type">Tipo de Equipo</Label>
            <Select value={itemType} onValueChange={setItemType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bulto">Por Bulto</SelectItem>
                <SelectItem value="serie">Por Número de Serie</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {itemType === "bulto" ? (
            <div className="space-y-2">
              <Label htmlFor="total_quantity">Cantidad Total</Label>
              <Input id="total_quantity" name="total_quantity" type="number" min="0" defaultValue="1" required />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Números de Serie</Label>
              <div className="flex space-x-2">
                <Input
                  value={serialInput}
                  onChange={(e) => setSerialInput(e.target.value)}
                  placeholder="Ingrese número de serie"
                  onKeyPress={(e) => e.key === "Enter" && (e.preventDefault(), addSerial())}
                />
                <Button type="button" onClick={addSerial} size="sm">
                  Añadir
                </Button>
              </div>
              {serials.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {serials.map((serial, index) => (
                    <Badge key={index} variant="secondary" className="mr-1">
                      {serial}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="ml-1 h-4 w-4 p-0"
                        onClick={() => removeSerial(index)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="price_per_day">Precio por Día</Label>
            <Input id="price_per_day" name="price_per_day" type="number" step="0.01" min="0" required />
          </div>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
              {loading ? "Guardando..." : "Guardar Equipo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
