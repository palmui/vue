import test from 'node:test';
import assert from 'node:assert/strict';
import * as aggregate from '@palmui/vue';
import * as navigation from '@palmui/vue-navigation';
import * as disclosure from '@palmui/vue-disclosure';
import * as choice from '@palmui/vue-choice';
import * as slider from '@palmui/vue-slider';
import { SearchInput } from '@palmui/vue-forms';

test('new component families are available through both public entry points', () => {
  for (const [family, names] of [[navigation,['Tabs','NavMenu','Pagination','TreeView']],[disclosure,['Accordion','Collapsible','SwapPanel']],[choice,['ChoiceChips','RatingPicker','TonePicker','CategoryScroller']],[slider,['Slider']]]) {
    for (const name of names) {
      assert.ok(family[name], name);
      assert.equal(aggregate[name], family[name], name);
    }
  }
  assert.ok(SearchInput);
  assert.equal(aggregate.SearchInput, SearchInput);
});
