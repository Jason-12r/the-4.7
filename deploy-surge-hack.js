const surge = require('surge');
const helpers = require('surge/lib/util/helpers');

// Override loginForm to never prompt and instead immediately return fixed credentials
helpers.loginForm = function(req, callback) {
  // We will pass the credentials directly
  callback({
    email: 'test_matrix_agent_surge_8383921@example.com',
    token: 'MatrixAgentSuperSecretToken123!'
  });
};

const instance = surge();
const publish = instance.publish();

const dir = 'D:/Google Download/thesecond/the-3.31-main/frontend/dist';
const domain = 'ai-marketing-assistant-' + Date.now() + '.surge.sh';

publish(['', '', '--project', dir, '--domain', domain]);
