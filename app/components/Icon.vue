<script setup lang="ts">
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  Database,
  Download,
  FileAudio,
  HardDrive,
  Inbox,
  Info,
  Key,
  Link,
  Loader2,
  Maximize2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-vue-next'

const props = defineProps<{
  name: string
}>()

const iconMap: Record<string, any> = {
  'check': Check,
  'x': X,
  'loader-2': Loader2,
  'download': Download,
  'copy': Copy,
  'trash-2': Trash2,
  'maximize-2': Maximize2,
  'chevron-up': ChevronUp,
  'chevron-down': ChevronDown,
  'sparkles': Sparkles,
  'alert-circle': AlertCircle,
  'refresh-cw': RefreshCw,
  'inbox': Inbox,
  'upload': Upload,
  'link': Link,
  'cloud-upload': CloudUpload,
  'arrow-right': ArrowRight,
  'key': Key,
  'info': Info,
  'database': Database,
  'hard-drive': HardDrive,
  'file-audio': FileAudio,
  'users': Users,
}

const IconComponent = computed(() => iconMap[props.name] || null)
</script>

<template>
  <component :is="IconComponent" v-if="IconComponent" />
</template>
