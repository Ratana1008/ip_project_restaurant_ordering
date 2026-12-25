import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import AppPager from '@/components/AppPager.vue'

describe('AppPager', () => {
  it('shows nothing when everything fits on one page', () => {
    const wrapper = mount(AppPager, { props: { page: 1, pageSize: 6, total: 6 } })
    expect(wrapper.find('.pager').exists()).toBe(false)
  })

  it('shows the page and disables Previous on the first page', () => {
    const wrapper = mount(AppPager, { props: { page: 1, pageSize: 6, total: 13 } })
    expect(wrapper.text()).toContain('Page 1 of 3')
    expect(wrapper.findAll('button')[0]?.attributes('disabled')).toBeDefined()
  })

  it('emits the next page, and disables Next on the last page', async () => {
    const wrapper = mount(AppPager, { props: { page: 2, pageSize: 6, total: 13 } })
    await wrapper.findAll('button')[1]?.trigger('click')
    expect(wrapper.emitted('go')?.[0]).toEqual([3])

    await wrapper.setProps({ page: 3 })
    expect(wrapper.findAll('button')[1]?.attributes('disabled')).toBeDefined()
  })
})
