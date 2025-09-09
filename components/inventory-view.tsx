"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Plus, Package, Upload, Trash2, Edit, MoreVertical } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import AddInventoryModal from "./add-inventory-modal"
import EditInventoryModal from "./edit-inventory-modal"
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

interface InventoryViewProps {
  inventory: InventoryItem[]
  formatCurrency: (amount: number) => string
}

export default function InventoryView({ inventory, formatCurrency }: InventoryViewProps) {
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)

  const handleClearInventory = async () => {
    if (confirm("¿Estás seguro de que quieres vaciar TODO el inventario?")) {
      try {
        const { data: items, error: fetchError } = await supabase.from("inventory").select("id")

        if (fetchError) throw fetchError

        if (items && items.length > 0) {
          const { error } = await supabase
            .from("inventory")
            .delete()
            .in(
              "id",
              items.map((item) => item.id),
            )

          if (error) throw error
          console.log(`Successfully deleted ${items.length} inventory items`)
        }
      } catch (error) {
        console.error("Error clearing inventory:", error)
        alert("Error al vaciar el inventario: " + (error as Error).message)
      }
    }
  }

  const handleEditItem = (item: InventoryItem) => {
    setEditingItem(item)
    setShowEditModal(true)
  }

  const handleDeleteItem = async (itemId: string) => {
    if (confirm("¿Estás seguro de que quieres eliminar este artículo?")) {
      try {
        const { error } = await supabase.from("inventory").delete().eq("id", itemId)

        if (error) throw error
      } catch (error) {
        console.error("Error deleting item:", error)
        alert("Error al eliminar el artículo: " + (error as Error).message)
      }
    }
  }

  const handleImportCSV = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".csv"
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (file) {
        const reader = new FileReader()
        reader.onload = async (e) => {
          try {
            const csv = e.target?.result as string
            const parsedData = parseCSV(csv)

            if (parsedData.length === 0) {
              throw new Error("No se encontraron datos válidos en el archivo CSV.")
            }

            if (confirm(`Se encontraron ${parsedData.length} items. ¿Quieres reemplazar tu inventario actual?`)) {
              // Clear existing inventory
              const { data: items, error: fetchError } = await supabase.from("inventory").select("id")
              if (fetchError) throw fetchError

              if (items && items.length > 0) {
                const { error: deleteError } = await supabase
                  .from("inventory")
                  .delete()
                  .in(
                    "id",
                    items.map((item) => item.id),
                  )
                if (deleteError) throw deleteError
              }

              // Insert new inventory
              const { error: insertError } = await supabase.from("inventory").insert(parsedData)
              if (insertError) throw insertError

              alert(`Se importaron ${parsedData.length} artículos exitosamente.`)
            }
          } catch (error) {
            console.error("CSV Import Error:", error)
            alert("Error al procesar el archivo CSV: " + (error as Error).message)
          }
        }
        reader.readAsText(file)
      }
    }
    input.click()
  }

  const parseCSV = (csvText: string) => {
    const lines = csvText.split(/\r\n|\n/).filter((line) => line.trim() !== "")
    if (lines.length < 2) {
      throw new Error("El archivo CSV debe tener al menos una línea de encabezado y una línea de datos.")
    }

    // Parse header
    const headers = parseCSVLine(lines[0]).map((h) => h.trim().toLowerCase())

    // Map different possible column names
    const columnMap: { [key: string]: string } = {
      name: "name",
      nombre: "name",
      category: "category",
      categoria: "category",
      categoría: "category",
      priceperday: "price_per_day",
      price_per_day: "price_per_day",
      precio: "price_per_day",
      precio_por_dia: "price_per_day",
      type: "type",
      tipo: "type",
      totalquantity: "total_quantity",
      total_quantity: "total_quantity",
      cantidad: "total_quantity",
      quantity: "total_quantity",
    }

    // Find required columns
    const nameCol = headers.findIndex((h) => columnMap[h] === "name")
    const categoryCol = headers.findIndex((h) => columnMap[h] === "category")
    const priceCol = headers.findIndex((h) => columnMap[h] === "price_per_day")
    const typeCol = headers.findIndex((h) => columnMap[h] === "type")
    const quantityCol = headers.findIndex((h) => columnMap[h] === "total_quantity")

    if (nameCol === -1 || categoryCol === -1 || priceCol === -1) {
      throw new Error("El CSV debe tener columnas para: nombre, categoría y precio por día")
    }

    const newInventory = []
    const errors: string[] = []

    for (let i = 1; i < lines.length; i++) {
      try {
        const data = parseCSVLine(lines[i])

        const name = data[nameCol]?.trim()
        const category = data[categoryCol]?.trim()
        const priceStr = data[priceCol]?.trim()
        const type = typeCol !== -1 ? data[typeCol]?.trim().toLowerCase() : "bulto"
        const quantityStr = quantityCol !== -1 ? data[quantityCol]?.trim() : "1"

        if (!name || !category || !priceStr) {
          errors.push(`Línea ${i + 1}: Faltan datos requeridos`)
          continue
        }

        const price = Number.parseFloat(priceStr)
        const quantity = Number.parseInt(quantityStr, 10)

        if (isNaN(price) || price < 0) {
          errors.push(`Línea ${i + 1}: Precio inválido (${priceStr})`)
          continue
        }

        if (isNaN(quantity) || quantity < 0) {
          errors.push(`Línea ${i + 1}: Cantidad inválida (${quantityStr})`)
          continue
        }

        const item = {
          name,
          category,
          price_per_day: price,
          type: type === "serie" || type === "serializado" ? ("serie" as const) : ("bulto" as const),
          total_quantity: quantity,
        }

        newInventory.push(item)
      } catch (error) {
        errors.push(`Línea ${i + 1}: Error de formato`)
      }
    }

    if (errors.length > 0) {
      console.warn("Errores en CSV:", errors)
      if (newInventory.length === 0) {
        throw new Error("No se pudieron procesar datos válidos. Errores: " + errors.slice(0, 3).join(", "))
      }
    }

    return newInventory
  }

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = []
    let current = ""
    let inQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]

      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++ // Skip next quote
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === "," && !inQuotes) {
        result.push(current)
        current = ""
      } else {
        current += char
      }
    }

    result.push(current)
    return result
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold font-serif">Inventario</h1>
          <p className="text-muted-foreground">Gestiona tu equipamiento disponible</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowAddModal(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="h-4 w-4 mr-2" />
            Añadir Equipo
          </Button>
          <Button onClick={handleImportCSV} variant="outline" className="bg-green-600 hover:bg-green-700 text-white">
            <Upload className="h-4 w-4 mr-2" />
            Importar CSV
          </Button>
          <Button onClick={handleClearInventory} variant="destructive">
            <Trash2 className="h-4 w-4 mr-2" />
            Vaciar
          </Button>
        </div>
      </div>

      {inventory.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Package className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">El inventario está vacío</h3>
            <p className="text-muted-foreground text-center mb-4">
              Añade un equipo o importa un archivo CSV para empezar.
            </p>
            <Button onClick={() => setShowAddModal(true)} className="bg-indigo-600 hover:bg-indigo-700">
              <Plus className="h-4 w-4 mr-2" />
              Añadir Primer Equipo
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {inventory.map((item) => {
            const count = item.total_quantity
            const typeLabel = item.type === "serie" ? "Serializado" : "Bulto"

            return (
              <Card key={item.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg font-semibold line-clamp-2">{item.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="shrink-0">
                        {typeLabel}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEditItem(item)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteItem(item.id)}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Eliminar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{item.category}</p>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Precio/día:</span>
                      <span className="font-semibold">{formatCurrency(item.price_per_day)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Cantidad:</span>
                      <span className="font-semibold">{count}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <AddInventoryModal open={showAddModal} onOpenChange={setShowAddModal} />
      <EditInventoryModal open={showEditModal} onOpenChange={setShowEditModal} item={editingItem} />
    </div>
  )
}
