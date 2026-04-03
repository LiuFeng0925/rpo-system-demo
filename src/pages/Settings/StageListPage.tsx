import React, { useEffect, useMemo } from 'react'
import { Info, Users, ListChecks } from 'lucide-react'
import { ToastList } from '../../components/Toast'
import {
  DISPLAY_FIELD_LABELS,
  OPERATION_LABELS,
  STAGE_TYPE_LABELS,
  TYPE_ALLOWED_OPERATIONS,
  TYPE_DEFAULTS,
} from '../../components/Settings/stageMeta'
import { useToast } from '../../hooks/useToast'
import { useStageStore } from '../../store/useStageStore'
import { toStageType } from '../../mock/templateStage'

const StageListPage: React.FC = () => {
  const stages = useStageStore(state => state.stages)
  const fetch = useStageStore(state => state.fetch)
  const { toasts } = useToast()

  useEffect(() => {
    void fetch()
  }, [fetch])

  const stageExamples = useMemo(() => {
    const grouped = new Map<string, string[]>()

    stages.forEach(stage => {
      const normalizedType = toStageType(stage.type)
      const nextExamples = grouped.get(normalizedType) ?? []
      if (!nextExamples.includes(stage.name)) {
        grouped.set(normalizedType, [...nextExamples, stage.name])
      }
    })

    return grouped
  }, [stages])

  const stageTypes = (Object.entries(STAGE_TYPE_LABELS) as Array<[keyof typeof STAGE_TYPE_LABELS, string]>)

  return (
    <div className="page">
      <ToastList toasts={toasts} />

      <div className="page-header">
        <h1 className="page-title">环节类型说明</h1>
      </div>

      <div style={{ background: '#fafafa', borderRadius: 'var(--radius-base)', padding: 20, marginBottom: 24, border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Info size={18} color="var(--primary-color)" />
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            本页改为只读说明页，用来解释固定 StageType 的默认字段与操作口径。
            实际流程结构请在“流程模板管理”中配置；岗位侧默认筛选人/默认面试官请在岗位创建弹框或岗位详情中维护。
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 16 }}>
        {stageTypes.map(([stageType, label]) => {
          const defaultFields = TYPE_DEFAULTS[stageType].displayFields
          const defaultOperations = TYPE_ALLOWED_OPERATIONS[stageType]
          const examples = stageExamples.get(stageType) ?? []

          return (
            <div
              key={stageType}
              style={{
                background: '#fff',
                border: '1px solid var(--border-color)',
                borderRadius: 12,
                padding: 20,
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{label}</h3>
                  <span className="tag tag-default">StageType: {stageType}</span>
                </div>
                {examples.length > 0 && (
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    示例环节：{examples.join('、')}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
                <div style={{ border: '1px solid var(--border-color-soft)', borderRadius: 10, padding: 16, background: '#fafafa' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 14, fontWeight: 500 }}>
                    <Users size={16} />
                    默认字段
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {defaultFields.length === 0 ? (
                      <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>暂无默认字段</span>
                    ) : defaultFields.map(field => (
                      <span key={field} className="tag tag-default">{DISPLAY_FIELD_LABELS[field] ?? field}</span>
                    ))}
                  </div>
                </div>

                <div style={{ border: '1px solid var(--border-color-soft)', borderRadius: 10, padding: 16, background: '#fafafa' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontSize: 14, fontWeight: 500 }}>
                    <ListChecks size={16} />
                    默认操作口径
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {defaultOperations.length === 0 ? (
                      <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>暂无默认操作</span>
                    ) : defaultOperations.map(operation => (
                      <span key={operation} className="tag tag-default">{OPERATION_LABELS[operation] ?? operation}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default StageListPage
